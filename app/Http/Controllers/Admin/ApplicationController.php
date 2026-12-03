<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreApplicationRequest;
use App\Http\Requests\UpdateApplicationRequest;
use App\Models\Application;
use App\Models\SystemSetting;
use App\Services\ApplicationDuplicator;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class ApplicationController extends Controller
{
    /**
     * Display a listing of applications.
     */
    public function index(): RedirectResponse
    {
        return redirect()->route('dashboard');
    }

    /**
     * Display settings for currently selected application.
     */
    public function settings(Request $request): Response
    {
        $sessionAppId = $request->session()->get('current_app_id');
        $application = null;

        $user = $request->user();
        abort_if(! $user, 403);

        if ($sessionAppId) {
            $application = Application::where('app_id', $sessionAppId)->first();
            if ($application && ! $user->canAccessApplication($application->id)) {
                $application = null;
            }
        }

        if (! $application) {
            $application = Application::query()
                ->when(! $user->hasAllApplicationAccess(), fn ($q) => $q->whereIn('id', $user->assigned_application_ids ?? []))
                ->first();
            if ($application) {
                $request->session()->put('current_app_id', $application->app_id);
            }
        }

        if (! $application) {
            if (! $user->hasAllApplicationAccess()) {
                abort(403, 'Belum ada aplikasi yang ditetapkan untuk akun Anda.');
            }

            abort(404, 'Belum ada aplikasi yang dibuat.');
        }

        $application->loadCount(['conversations', 'knowledgeSources', 'knowledgeChunks']);

        return Inertia::render('admin/settings/index', [
            'application' => $application,
        ]);
    }

    /**
     * Show the form for creating a new application.
     */
    public function create(Request $request): Response
    {
        abort_if(! $request->user()?->canCreateApplications(), 403, 'Hanya Super Admin yang berhak membuat aplikasi baru.');

        $defaultModel = SystemSetting::get('ai_model') ?: config('ai.model', 'openai/gpt-oss-120b');

        return Inertia::render('admin/applications/create', [
            'defaults' => [
                'model' => $defaultModel,
                'temperature' => 0.70,
                'max_tokens' => 2048,
                'system_prompt' => 'Anda adalah asisten AI yang ramah, sopan, dan profesional. Jawablah setiap pertanyaan secara jelas dan ringkas berdasarkan informasi yang relevan.',
            ],
        ]);
    }

    /**
     * Store a newly created application in storage.
     */
    public function store(StoreApplicationRequest $request): RedirectResponse
    {
        abort_if(! $request->user()?->canCreateApplications(), 403, 'Hanya Super Admin yang berhak membuat aplikasi baru.');

        $application = Application::create($request->validated());

        // Set as current app in session
        $request->session()->put('current_app_id', $application->app_id);

        return redirect()
            ->route('dashboard')
            ->with('success', "Aplikasi '{$application->name}' berhasil dibuat.");
    }

    /**
     * Duplicate an existing application with all settings, cloned media URIs, and knowledge base.
     */
    public function duplicate(Request $request, Application $application, ApplicationDuplicator $duplicator): RedirectResponse
    {
        abort_if(! $request->user()?->canCreateApplications(), 403, 'Hanya Super Admin yang berhak menduplikat aplikasi.');

        $rawAppId = trim((string) $request->input('app_id', ''));
        if ($rawAppId !== '') {
            $request->merge(['app_id' => Str::slug($rawAppId)]);
        }

        $validated = $request->validate([
            'name' => ['nullable', 'string', 'max:100'],
            'app_id' => ['nullable', 'string', 'max:50', 'alpha_dash:ascii', 'unique:applications,app_id'],
        ], [
            'app_id.unique' => 'App ID sudah digunakan oleh aplikasi lain.',
            'app_id.alpha_dash' => 'App ID hanya boleh berisi huruf, angka, tanda hubung (-), dan garis bawah (_).',
        ]);

        $duplicated = $duplicator->duplicate(
            $application,
            $validated['name'] ?? null,
            $validated['app_id'] ?? null,
        );

        $request->session()->put('current_app_id', $duplicated->app_id);

        return redirect()
            ->route('setting')
            ->with('success', "Aplikasi '{$application->name}' berhasil diduplikat menjadi '{$duplicated->name}'.");
    }

    /**
     * Show the form for editing the specified application.
     */
    public function edit(Request $request, Application $application): Response
    {
        $user = $request->user();
        abort_if(! $user?->isSuperAdmin() || ! $user->canAccessApplication($application->id), 403, 'Anda tidak memiliki akses ke pengaturan aplikasi ini.');

        $application->loadCount(['conversations', 'knowledgeSources', 'knowledgeChunks']);

        return Inertia::render('admin/applications/edit', [
            'application' => $application,
        ]);
    }

    /**
     * Update the specified application in storage.
     */
    public function update(UpdateApplicationRequest $request, Application $application): RedirectResponse
    {
        $user = $request->user();
        abort_if(! $user || ! $user->canAccessApplication($application->id), 403, 'Anda tidak memiliki akses untuk memperbarui pengaturan bot.');

        if (! $user->isSuperAdmin()) {
            $cannedResponses = collect(data_get($request->validated(), 'chat_settings.canned_responses', []))
                ->map(fn (array $item): array => [
                    'id' => (string) ($item['id'] ?? 'cr-'.uniqid()),
                    'shortcut' => strtolower(ltrim(trim((string) $item['shortcut']), '# ')),
                    'content' => trim((string) $item['content']),
                    'scope' => ($item['scope'] ?? 'shared') === 'private' ? 'private' : 'shared',
                    'created_by' => (string) ($item['created_by'] ?? $user->name),
                    'updated_at' => (string) ($item['updated_at'] ?? now()->translatedFormat('d F Y')),
                ])
                ->values()
                ->all();

            $chatSettings = is_array($application->chat_settings) ? $application->chat_settings : [];
            $chatSettings['canned_responses'] = $cannedResponses;

            $application->update([
                'chat_settings' => $chatSettings,
            ]);

            return back()
                ->with('success', "Daftar automate untuk '{$application->name}' berhasil diperbarui.");
        }

        $application->update($request->validated());

        // Keep current session in sync with updated app_id
        $request->session()->put('current_app_id', $application->app_id);

        return back()
            ->with('success', "Pengaturan aplikasi '{$application->name}' berhasil diperbarui.");
    }

    /**
     * Remove the specified application from storage.
     */
    public function destroy(Request $request, Application $application): RedirectResponse
    {
        $user = $request->user();
        abort_if(! $user?->isSuperAdmin() || ! $user->canAccessApplication($application->id), 403, 'Anda tidak memiliki hak akses untuk menghapus aplikasi ini.');

        $name = $application->name;
        $appId = $application->app_id;

        $application->delete();

        if ($request->session()->get('current_app_id') === $appId) {
            $nextAppId = Application::query()
                ->when(! $user->hasAllApplicationAccess(), fn ($q) => $q->whereIn('id', $user->assigned_application_ids ?? []))
                ->value('app_id');
            $request->session()->put('current_app_id', $nextAppId);
        }

        return redirect()
            ->route('dashboard')
            ->with('success', "Aplikasi '{$name}' telah dihapus.");
    }

    /**
     * Toggle the active status of the application.
     */
    public function toggleStatus(Request $request, Application $application): RedirectResponse
    {
        $user = $request->user();
        abort_if(! $user?->isSuperAdmin() || ! $user->canAccessApplication($application->id), 403, 'Anda tidak memiliki hak akses untuk mengubah status aplikasi ini.');

        $application->update(['is_active' => ! $application->is_active]);

        $status = $application->is_active ? 'diaktifkan' : 'dinonaktifkan';

        return back()->with('success', "Aplikasi '{$application->name}' berhasil {$status}.");
    }

    /**
     * Switch the current active application in session.
     */
    public function switchCurrent(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'app_id' => ['required', 'string', 'exists:applications,app_id'],
        ]);

        $app = Application::where('app_id', $validated['app_id'])->first();
        if ($app && ! $request->user()?->canAccessApplication($app->id)) {
            abort(403, 'Anda tidak memiliki akses ke aplikasi ini.');
        }

        $request->session()->put('current_app_id', $validated['app_id']);

        return back()->with('success', 'Aplikasi aktif berhasil diganti.');
    }
}
