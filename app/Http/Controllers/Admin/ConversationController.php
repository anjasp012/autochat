<?php

namespace App\Http\Controllers\Admin;

use App\Events\MessageSent;
use App\Http\Controllers\ChatController;
use App\Http\Controllers\Controller;
use App\Models\Application;
use App\Models\BotEscalation;
use App\Models\Conversation;
use App\Models\Message;
use App\Models\User;
use App\Support\WibDate;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class ConversationController extends Controller
{
    /**
     * Display a listing of conversations (WhatsApp-style live console).
     */
    public function index(Request $request): Response
    {
        return $this->renderConsole($request, null);
    }

    /**
     * Display a specific conversation in the live console.
     */
    public function show(Request $request, Conversation $conversation): Response
    {
        return $this->renderConsole($request, $conversation);
    }

    /**
     * Helper to render the WhatsApp-style 2-column live console.
     */
    protected function renderConsole(Request $request, ?Conversation $activeConversation): Response
    {
        $user = $request->user();
        if ($activeConversation) {
            $this->authorizeConversationAccess($request, $activeConversation);
        }

        $search = $request->query('search');
        $status = $request->query('status'); // 'taken_over', 'ai', 'all'
        $agent = $request->query('agent'); // 'all', 'bot', or numeric user ID

        // Ambil aplikasi yang sedang dipilih di sidebar / session
        $sessionAppId = $request->session()->get('current_app_id');
        $currentApp = null;

        if ($sessionAppId) {
            $currentApp = Application::where('app_id', $sessionAppId)->first();
            if ($currentApp && $user && ! $user->canAccessApplication($currentApp->id)) {
                $currentApp = null;
            }
        }

        if (! $currentApp && $user) {
            $currentApp = Application::query()
                ->when(! $user->hasAllApplicationAccess(), fn ($q) => $q->whereIn('id', $user->assigned_application_ids ?? []))
                ->first();
            if ($currentApp) {
                $request->session()->put('current_app_id', $currentApp->app_id);
            }
        }

        Conversation::syncExpiredConversations($currentApp?->id);

        $baseQuery = Conversation::query()
            ->when($currentApp, fn ($query, $app) => $query->where('application_id', $app->id), fn ($query) => $query->whereRaw('1 = 0'));

        $counts = [
            'inbox' => (clone $baseQuery)->whereNull('ended_reason')->count(),
            'all' => (clone $baseQuery)->count(),
            'waiting' => (clone $baseQuery)->whereNull('ended_reason')->where('is_waiting_admin', true)->count(),
            'mine' => (clone $baseQuery)->where('is_taken_over', true)->where('taken_over_by', $request->user()?->id)->count(),
            'bot' => (clone $baseQuery)->whereNull('ended_reason')->where('is_taken_over', false)->count(),
            'ended' => (clone $baseQuery)->whereNotNull('ended_reason')->count(),
        ];

        $conversations = (clone $baseQuery)
            ->with([
                'application:id,app_id,name',
                'takenOverBy:id,name',
                'endedBy:id,name',
                'latestMessage.sender:id,name',
                'latestAdminMessage.sender:id,name',
            ])
            ->withCount('messages')
            ->when($search, function ($query, $search) {
                $query->where(function ($q) use ($search) {
                    $q->where('uuid', 'like', "%{$search}%")
                        ->orWhere('user_identifier', 'like', "%{$search}%")
                        ->orWhere('ip_address', 'like', "%{$search}%")
                        ->orWhereHas('messages', fn ($mq) => $mq->where('content', 'like', "%{$search}%"));
                });
            })
            ->when($status === 'inbox', fn ($q) => $q->whereNull('ended_reason'))
            ->when($status === 'waiting', fn ($q) => $q->whereNull('ended_reason')->where('is_waiting_admin', true))
            ->when($status === 'mine', fn ($q) => $q->where('is_taken_over', true)->where('taken_over_by', $request->user()?->id))
            ->when($status === 'bot' || $status === 'ai', fn ($q) => $q->whereNull('ended_reason')->where('is_taken_over', false))
            ->when($status === 'ended', fn ($q) => $q->whereNotNull('ended_reason'))
            ->when($status === 'taken_over', fn ($q) => $q->where('is_taken_over', true))
            ->when($agent === 'bot', function ($q) {
                $q->whereNull('ended_by')
                    ->whereNull('taken_over_by')
                    ->whereDoesntHave('messages', fn ($mq) => $mq->where('role', 'admin'));
            })
            ->when($agent && is_numeric($agent), function ($q) use ($agent) {
                $agentId = (int) $agent;
                $q->where(function ($sub) use ($agentId) {
                    $sub->where('ended_by', $agentId)
                        ->orWhere('taken_over_by', $agentId)
                        ->orWhereHas('messages', fn ($mq) => $mq->where('role', 'admin')->where('user_id', $agentId));
                });
            })
            ->orderBy('last_activity_at', 'desc')
            ->get()
            ->map(function ($c) {
                if (empty($c->user_identifier)) {
                    $firstMsg = Message::where('conversation_id', $c->id)
                        ->where('role', 'user')
                        ->orderBy('id', 'asc')
                        ->value('content');
                    if ($firstMsg) {
                        if (preg_match('/User ID saya:\s*([^.]+)/i', $firstMsg, $m)) {
                            $c->user_identifier = trim($m[1]);
                            $c->saveQuietly();
                        } elseif (preg_match('/Username:\*{0,2}\s*([^\n\r]+)/i', $firstMsg, $m)) {
                            $c->user_identifier = trim(str_replace('*', '', $m[1]));
                            $c->saveQuietly();
                        }
                    }
                }

                if (empty($c->city) && ! empty($c->ip_address)) {
                    $city = ChatController::resolveCityFromIp($c->ip_address);
                    if ($city) {
                        $c->city = $city;
                        $c->saveQuietly();
                    }
                }

                $c->setAttribute('handled_by_name', $c->resolveHandledByName());

                return $c;
            });

        $historicalAgentIds = (clone $baseQuery)
            ->where(function ($q) {
                $q->whereNotNull('ended_by')->orWhereNotNull('taken_over_by');
            })
            ->get(['ended_by', 'taken_over_by'])
            ->flatMap(fn (Conversation $c) => [$c->ended_by, $c->taken_over_by])
            ->merge(
                Message::query()
                    ->whereIn('conversation_id', (clone $baseQuery)->select('id'))
                    ->where('role', 'admin')
                    ->whereNotNull('user_id')
                    ->distinct()
                    ->pluck('user_id')
            )
            ->filter()
            ->unique()
            ->all();

        $agents = $currentApp
            ? User::query()
                ->orderBy('name')
                ->get(['id', 'name', 'role', 'is_admin', 'assigned_application_ids'])
                ->filter(fn (User $u): bool => ($user === null || $u->isVisibleTo($user)) && ($u->canAccessApplication($currentApp->id) || in_array($u->id, $historicalAgentIds, true)))
                ->map(fn (User $u): array => [
                    'id' => (string) $u->id,
                    'name' => $u->name,
                    'role' => $u->role,
                ])
                ->values()
            : collect();

        // Default ke percakapan pertama jika tidak ditentukan
        if (! $activeConversation && $conversations->isNotEmpty()) {
            $activeConversation = $conversations->first();
        }

        if ($activeConversation) {
            if (empty($activeConversation->city) && ! empty($activeConversation->ip_address)) {
                $city = ChatController::resolveCityFromIp($activeConversation->ip_address);
                if ($city) {
                    $activeConversation->city = $city;
                    $activeConversation->saveQuietly();
                }
            }
            if (empty($activeConversation->user_identifier)) {
                $firstMsg = Message::where('conversation_id', $activeConversation->id)
                    ->where('role', 'user')
                    ->orderBy('id', 'asc')
                    ->value('content');
                if ($firstMsg) {
                    if (preg_match('/User ID saya:\s*([^.]+)/i', $firstMsg, $m)) {
                        $activeConversation->user_identifier = trim($m[1]);
                        $activeConversation->saveQuietly();
                    } elseif (preg_match('/Username:\*{0,2}\s*([^\n\r]+)/i', $firstMsg, $m)) {
                        $activeConversation->user_identifier = trim(str_replace('*', '', $m[1]));
                        $activeConversation->saveQuietly();
                    }
                }
            }

            $activeConversation->load([
                'application:id,app_id,name,is_active',
                'takenOverBy:id,name,email',
                'endedBy:id,name',
                'latestAdminMessage.sender:id,name',
                'messages' => fn ($q) => $q->with('sender:id,name')->orderBy('created_at', 'asc'),
            ]);
            $activeConversation->setAttribute('handled_by_name', $activeConversation->resolveHandledByName());
        }

        return Inertia::render('admin/conversations/index', [
            'conversations' => $conversations,
            'activeConversation' => $activeConversation,
            'counts' => $counts,
            'agents' => $agents,
            'filters' => [
                'search' => $search,
                'status' => $status ?: 'all',
                'agent' => $agent ?: 'all',
            ],
            'selectedApp' => $currentApp ? [
                'id' => $currentApp->id,
                'app_id' => $currentApp->app_id,
                'name' => $currentApp->name,
                'is_active' => (bool) $currentApp->is_active,
                'canned_responses' => $currentApp->chat_settings['canned_responses'] ?? [],
            ] : null,
        ]);
    }

    /**
     * Helper to verify user has access to conversation's application.
     */
    protected function authorizeConversationAccess(Request $request, Conversation $conversation): void
    {
        $user = $request->user();
        if ($user && ! $user->canAccessApplication($conversation->application_id)) {
            abort(403, 'Anda tidak memiliki hak akses untuk percakapan pada aplikasi ini.');
        }
    }

    /**
     * Take over conversation from AI (Admin human agent intervenes).
     */
    public function takeover(Request $request, Conversation $conversation): RedirectResponse
    {
        $this->authorizeConversationAccess($request, $conversation);

        $user = $request->user();
        if ($conversation->is_taken_over && $conversation->taken_over_by && (int) $conversation->taken_over_by !== (int) $user?->id && ! $user?->isSuperAdmin()) {
            $takenOverName = $conversation->takenOverBy?->name ?? 'Admin lain';

            return back()->with('error', "Percakapan ini sedang ditangani oleh {$takenOverName}.");
        }

        $conversation->update([
            'is_taken_over' => true,
            'is_waiting_admin' => false,
            'taken_over_at' => now(),
            'taken_over_by' => $user?->id,
            'last_activity_at' => now(),
        ]);

        BotEscalation::where('conversation_id', $conversation->id)->update([
            'is_read' => true,
            'is_resolved' => true,
        ]);

        $csName = $user?->name ?: 'Admin CS';
        $systemMessage = Message::create([
            'conversation_id' => $conversation->id,
            'user_id' => $user?->id,
            'sender_name' => $csName,
            'role' => 'system',
            'content' => 'Percakapan telah diambil alih oleh Admin CS.',
        ]);

        MessageSent::safeDispatch($systemMessage);

        return back()->with('success', 'Percakapan berhasil diambil alih. AI tidak akan menjawab otomatis.');
    }

    /**
     * Release takeover back to AI.
     */
    public function releaseTakeover(Request $request, Conversation $conversation): RedirectResponse
    {
        $this->authorizeConversationAccess($request, $conversation);

        $user = $request->user();
        if ($conversation->is_taken_over && $conversation->taken_over_by && (int) $conversation->taken_over_by !== (int) $user?->id && ! $user?->isSuperAdmin()) {
            $takenOverName = $conversation->takenOverBy?->name ?? 'Admin lain';

            return back()->with('error', "Hanya {$takenOverName} atau Admin Utama yang dapat mengembalikan percakapan ini ke bot.");
        }

        $conversation->update([
            'is_taken_over' => false,
            'taken_over_at' => null,
            'taken_over_by' => null,
            'last_activity_at' => now(),
        ]);

        $csName = $user?->name ?: 'Admin CS';
        $systemMessage = Message::create([
            'conversation_id' => $conversation->id,
            'user_id' => $user?->id,
            'sender_name' => $csName,
            'role' => 'system',
            'content' => 'Percakapan telah dialihkan kembali ke asisten otomatis.',
        ]);

        MessageSent::safeDispatch($systemMessage);

        return back()->with('success', 'Percakapan telah dikembalikan ke asisten AI.');
    }

    /**
     * Get JSON messages for a conversation (for fast background polling & syncing).
     */
    public function messages(Request $request, Conversation $conversation): JsonResponse
    {
        $this->authorizeConversationAccess($request, $conversation);
        $conversation->syncTimeoutStatus();

        $conversation->loadMissing(['takenOverBy:id,name', 'endedBy:id,name', 'latestAdminMessage.sender:id,name']);

        $messages = $conversation->messages()
            ->with('sender:id,name')
            ->orderBy('created_at', 'asc')
            ->get(['id', 'conversation_id', 'user_id', 'sender_name', 'role', 'content', 'media_url', 'media_type', 'created_at'])
            ->map(fn (Message $m) => [
                'id' => $m->id,
                'conversation_id' => $m->conversation_id,
                'user_id' => $m->user_id,
                'sender_name' => $m->sender?->name ?? $m->sender_name ?? ($m->role === 'admin' ? $conversation->takenOverBy?->name : null),
                'role' => $m->role,
                'content' => $m->content,
                'media_url' => $m->media_url,
                'media_type' => $m->media_type,
                'created_at' => WibDate::formatDateTime($m->created_at),
            ]);

        return response()->json([
            'uuid' => $conversation->uuid,
            'is_taken_over' => (bool) $conversation->is_taken_over,
            'is_waiting_admin' => (bool) $conversation->is_waiting_admin,
            'ended_reason' => $conversation->ended_reason,
            'ended_at' => $conversation->ended_at?->toIso8601String(),
            'ended_by' => $conversation->endedBy ? [
                'id' => $conversation->endedBy->id,
                'name' => $conversation->endedBy->name,
            ] : null,
            'handled_by_name' => $conversation->resolveHandledByName(),
            'taken_over_by' => $conversation->takenOverBy ? [
                'id' => $conversation->takenOverBy->id,
                'name' => $conversation->takenOverBy->name,
            ] : null,
            'messages' => $messages,
        ]);
    }

    /**
     * Expand standalone #shortcut automation tag against application settings as a backend safeguard.
     */
    protected function expandAutomationShortcut(Application $application, string $content): string
    {
        if (! preg_match('/^#([a-z0-9_-]+)$/i', trim($content), $matches)) {
            return $content;
        }

        $tag = strtolower($matches[1]);
        $canned = $application->chat_settings['canned_responses'] ?? [];

        if (! is_array($canned)) {
            return $content;
        }

        foreach ($canned as $item) {
            $shortcut = strtolower(ltrim(trim((string) ($item['shortcut'] ?? '')), '#'));
            $itemContent = trim((string) ($item['content'] ?? ''));

            if ($shortcut === $tag && $itemContent !== '') {
                return $itemContent;
            }
        }

        return $content;
    }

    /**
     * Admin replies directly to the visitor.
     */
    public function reply(Request $request, Conversation $conversation): RedirectResponse|JsonResponse
    {
        $this->authorizeConversationAccess($request, $conversation);
        $conversation->syncTimeoutStatus();

        if ($conversation->ended_reason !== null) {
            $endedMsg = 'Sesi percakapan ini telah berakhir.';
            if ($request->wantsJson()) {
                return response()->json(['error' => $endedMsg], 422);
            }

            return back()->with('error', $endedMsg);
        }

        $user = $request->user();
        if ($conversation->is_taken_over && $conversation->taken_over_by && (int) $conversation->taken_over_by !== (int) $user?->id) {
            $takenOverName = $conversation->takenOverBy?->name ?? 'Admin lain';
            $errorMsg = "Percakapan ini sedang ditangani oleh {$takenOverName}. Anda tidak dapat membalas.";
            if ($request->wantsJson()) {
                return response()->json(['error' => $errorMsg], 403);
            }

            return back()->with('error', $errorMsg);
        }

        $validated = $request->validate([
            'message' => ['nullable', 'string', 'max:4000'],
            'attachment' => ['nullable', 'file', 'max:25600', 'mimes:jpg,jpeg,png,gif,webp,mp4,webm,mov,ogg'],
        ], [
            'attachment.max' => 'Ukuran file lampiran maksimal 25 MB.',
            'attachment.mimes' => 'Format file harus berupa gambar (JPG, PNG, WebP, GIF) atau video (MP4, WebM, MOV).',
            'attachment.uploaded' => 'File gagal diunggah. Ukuran file melebihi batas upload server (upload_max_filesize di PHP VPS).',
        ]);

        $content = trim($validated['message'] ?? '');
        if ($content !== '' && $conversation->application) {
            $content = $this->expandAutomationShortcut($conversation->application, $content);
        }
        $mediaUrl = null;
        $mediaType = null;

        if ($request->hasFile('attachment')) {
            $file = $request->file('attachment');
            $extension = strtolower($file->getClientOriginalExtension());
            $imageExtensions = ['jpg', 'jpeg', 'png', 'gif', 'webp'];
            $videoExtensions = ['mp4', 'webm', 'mov', 'ogg'];

            if (in_array($extension, $imageExtensions, true)) {
                $mediaType = 'image';
            } elseif (in_array($extension, $videoExtensions, true)) {
                $mediaType = 'video';
            }

            if ($mediaType) {
                $filename = Str::random(24).'.'.$extension;
                $path = $file->storeAs('chat_media', $filename, 'public');
                $mediaUrl = '/storage/'.$path;
            }
        }

        if ($content === '' && ! $mediaUrl) {
            if ($request->wantsJson()) {
                return response()->json(['error' => 'Pesan atau lampiran tidak boleh kosong.'], 422);
            }

            return back()->withErrors(['message' => 'Pesan atau lampiran tidak boleh kosong.']);
        }

        if ($content === '' && $mediaUrl) {
            $content = $mediaType === 'video' ? '[Video]' : '[Gambar]';
        }

        $conversation->update([
            'is_taken_over' => true,
            'is_waiting_admin' => false,
            'taken_over_at' => $conversation->taken_over_at ?? now(),
            'taken_over_by' => $conversation->taken_over_by ?? $request->user()?->id,
            'last_activity_at' => now(),
        ]);

        $csName = $user?->name ?: 'Admin CS';
        $adminMessage = Message::create([
            'conversation_id' => $conversation->id,
            'user_id' => $user?->id,
            'sender_name' => $csName,
            'role' => 'admin',
            'content' => $content,
            'media_url' => $mediaUrl,
            'media_type' => $mediaType,
            'tokens_used' => 0,
        ]);

        BotEscalation::where('conversation_id', $conversation->id)->update([
            'is_read' => true,
            'is_resolved' => true,
        ]);

        $adminMessage->setRelation('conversation', $conversation->fresh(['application', 'takenOverBy']));
        MessageSent::safeDispatch($adminMessage);

        if ($request->wantsJson()) {
            return response()->json([
                'success' => true,
                'message' => [
                    'id' => $adminMessage->id,
                    'role' => $adminMessage->role,
                    'sender_name' => $adminMessage->sender_name ?? $user?->name,
                    'content' => $adminMessage->content,
                    'media_url' => $adminMessage->media_url,
                    'media_type' => $adminMessage->media_type,
                    'created_at' => WibDate::formatDateTime($adminMessage->created_at),
                ],
            ]);
        }

        return back()->with('success', 'Pesan balasan admin berhasil dikirim.');
    }

    /**
     * Mark conversation as completed by admin.
     */
    public function complete(Request $request, Conversation $conversation): RedirectResponse
    {
        $this->authorizeConversationAccess($request, $conversation);

        $conversation->markAsEnded('admin', now(), null, $request->user());

        return back()->with('success', 'Percakapan telah ditandai selesai.');
    }

    /**
     * Delete a conversation.
     */
    public function destroy(Request $request, Conversation $conversation): RedirectResponse
    {
        abort_if(! $request->user()?->isSuperAdmin(), 403, 'Hanya Admin Utama yang berhak menghapus percakapan.');

        $this->authorizeConversationAccess($request, $conversation);

        $conversation->delete();

        return redirect()
            ->route('conversations.index')
            ->with('success', 'Riwayat percakapan berhasil dihapus.');
    }

    /**
     * Delete all conversations (Hapus semua percakapan).
     */
    public function destroyAll(Request $request): RedirectResponse
    {
        $user = $request->user();
        abort_if(! $user?->isSuperAdmin(), 403, 'Hanya Admin Utama yang berhak menghapus semua riwayat percakapan.');

        $sessionAppId = $request->session()->get('current_app_id');
        $app = $sessionAppId ? Application::where('app_id', $sessionAppId)->first() : null;

        if ($app && ! $user->canAccessApplication($app->id)) {
            abort(403, 'Anda tidak memiliki hak akses untuk aplikasi ini.');
        }

        if (! $app) {
            $app = Application::query()
                ->when(! $user->hasAllApplicationAccess(), fn ($q) => $q->whereIn('id', $user->assigned_application_ids ?? []))
                ->first();
        }

        if (! $app) {
            return redirect()
                ->route('conversations.index')
                ->with('error', 'Tidak ada aplikasi aktif yang dapat dihapus riwayatnya.');
        }

        $query = Conversation::query()->where('application_id', $app->id);

        $conversationIds = $query->pluck('id');
        BotEscalation::whereIn('conversation_id', $conversationIds)->delete();
        Message::whereIn('conversation_id', $conversationIds)->delete();
        $query->delete();

        return redirect()
            ->route('conversations.index')
            ->with('success', 'Semua riwayat percakapan berhasil dihapus.');
    }
}
