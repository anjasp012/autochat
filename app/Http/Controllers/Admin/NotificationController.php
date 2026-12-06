<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Application;
use App\Models\BotEscalation;
use App\Models\Conversation;
use App\Support\WibDate;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class NotificationController extends Controller
{
    /**
     * Get recent bot escalation notifications and total chat attention counts for the active application.
     */
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $currentApp = Application::resolveForSessionOrFirst($user, $request);

        if (! $currentApp) {
            return response()->json([
                'notifications' => [],
                'unread_count' => 0,
                'chat_notifications' => [
                    'unread_escalations' => 0,
                    'unread_chats' => 0,
                    'total_notifications' => 0,
                ],
            ]);
        }

        $notifications = BotEscalation::query()
            ->where('application_id', $currentApp->id)
            ->with(['application:id,app_id,name', 'conversation:id,uuid'])
            ->latest('id')
            ->limit(20)
            ->get()
            ->map(fn (BotEscalation $item) => [
                'id' => $item->id,
                'application_name' => $item->application?->name ?? 'Chatbot',
                'application_app_id' => $item->application?->app_id ?? '',
                'conversation_uuid' => $item->conversation?->uuid ?? '',
                'user_identifier' => $item->user_identifier ?? 'Pengunjung',
                'type' => $item->type,
                'title' => $item->title,
                'message' => $item->message,
                'is_read' => (bool) $item->is_read,
                'created_at' => $item->created_at?->diffForHumans() ?? 'Baru saja',
                'created_at_time' => WibDate::formatCompact($item->created_at),
            ]);

        $counts = Conversation::countUnreadAttentionForUser($user, $currentApp->id);

        return response()->json([
            'notifications' => $notifications,
            'unread_count' => $counts['unread_escalations'],
            'chat_notifications' => $counts,
        ]);
    }

    /**
     * Mark a single escalation notification as read.
     */
    public function markAsRead(Request $request, BotEscalation $escalation): JsonResponse
    {
        $user = $request->user();
        abort_if(! $user || ! $user->canAccessApplication($escalation->application_id), 403, 'Anda tidak memiliki akses ke notifikasi aplikasi ini.');

        $escalation->update(['is_read' => true]);

        $currentApp = Application::resolveForSessionOrFirst($user, $request);
        $counts = $currentApp
            ? Conversation::countUnreadAttentionForUser($user, $currentApp->id)
            : ['unread_escalations' => 0, 'unread_chats' => 0, 'total_notifications' => 0];

        return response()->json([
            'success' => true,
            'unread_count' => $counts['unread_escalations'],
            'chat_notifications' => $counts,
        ]);
    }

    /**
     * Mark all escalation notifications as read for the active application.
     */
    public function markAllAsRead(Request $request): JsonResponse
    {
        $user = $request->user();
        $currentApp = Application::resolveForSessionOrFirst($user, $request);

        if ($currentApp) {
            BotEscalation::where('is_read', false)
                ->where('application_id', $currentApp->id)
                ->update(['is_read' => true]);
        }

        $counts = $currentApp
            ? Conversation::countUnreadAttentionForUser($user, $currentApp->id)
            : ['unread_escalations' => 0, 'unread_chats' => 0, 'total_notifications' => 0];

        return response()->json([
            'success' => true,
            'unread_count' => $counts['unread_escalations'],
            'chat_notifications' => $counts,
        ]);
    }
}
