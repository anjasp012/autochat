<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Models\Application;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class UserController extends Controller
{
    /**
     * Display a listing of admin and operator users.
     */
    public function index(Request $request): Response
    {
        $actor = $request->user();
        abort_if(! $actor?->isSuperAdmin(), 403, 'Hanya Admin Utama yang berhak mengakses kelola pengguna.');

        $users = User::query()
            ->select(['id', 'name', 'email', 'role', 'is_admin', 'assigned_application_ids', 'created_at'])
            ->orderBy('id', 'asc')
            ->get()
            ->filter(fn (User $user): bool => $user->isVisibleTo($actor))
            ->values()
            ->map(fn (User $user): array => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'role' => $user->role ?: ($user->is_admin ? 'admin' : 'operator'),
                'assigned_application_ids' => $user->assigned_application_ids ?? [],
                'created_at' => $user->created_at?->format('d M Y, H:i') ?? '-',
            ]);

        $applications = Application::query()
            ->when(! $actor->hasAllApplicationAccess(), fn ($q) => $q->whereIn('id', $actor->assigned_application_ids ?? []))
            ->select(['id', 'app_id', 'name', 'is_active'])
            ->orderBy('name', 'asc')
            ->get();

        return Inertia::render('settings/users', [
            'users' => $users,
            'applications' => $applications,
            'canManageSuperAdmin' => (bool) $actor->isPrimarySuperAdmin(),
        ]);
    }

    /**
     * Store a newly created user.
     */
    public function store(Request $request): RedirectResponse
    {
        $actor = $request->user();
        abort_if(! $actor?->isSuperAdmin(), 403, 'Hanya Admin yang berhak menambah pengguna baru.');

        if (! $actor->isPrimarySuperAdmin() && in_array($request->input('role'), ['admin', 'super_admin'], true)) {
            abort(403, 'Hanya Super Admin yang berhak membuat akun Admin atau Super Admin.');
        }

        $allowedRoles = $actor->isPrimarySuperAdmin()
            ? ['operator', 'admin', 'super_admin']
            : ['operator'];

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'string', 'lowercase', 'email', 'max:255', 'unique:users,email'],
            'password' => ['required', 'string', 'min:8'],
            'role' => ['required', Rule::in($allowedRoles)],
            'assigned_application_ids' => ['nullable', 'array'],
            'assigned_application_ids.*' => ['integer', 'exists:applications,id'],
        ]);

        $isPrimarySuper = $validated['role'] === 'super_admin';
        $requestedAppIds = array_values(array_unique(array_map('intval', $validated['assigned_application_ids'] ?? [])));

        if (! $isPrimarySuper && ! $actor->hasAllApplicationAccess()) {
            $actorAppIds = array_map('intval', $actor->assigned_application_ids ?? []);
            if (array_diff($requestedAppIds, $actorAppIds) !== []) {
                abort(403, 'Anda hanya dapat menetapkan aplikasi yang menjadi hak akses Anda.');
            }
        }

        User::create([
            'name' => $validated['name'],
            'email' => $validated['email'],
            'password' => Hash::make($validated['password']),
            'role' => $validated['role'],
            'is_admin' => $validated['role'] !== 'operator',
            'assigned_application_ids' => $isPrimarySuper ? null : $requestedAppIds,
        ]);

        return back()->with('success', "Pengguna '{$validated['name']}' berhasil ditambahkan.");
    }

    /**
     * Update the specified user.
     */
    public function update(Request $request, User $user): RedirectResponse
    {
        $actor = $request->user();
        abort_if(! $actor?->isSuperAdmin(), 403, 'Hanya Admin yang berhak memperbarui pengguna.');

        if ($user->isPrimarySuperAdmin() && ! $actor->isPrimarySuperAdmin()) {
            abort(403, 'Hanya Super Admin yang berhak mengelola akun Super Admin.');
        }

        if (! $user->isVisibleTo($actor)) {
            abort(403, 'Anda tidak berhak mengelola pengguna dari admin lain atau aplikasi di luar cakupan Anda.');
        }

        $isEditingSelfAsRegularAdmin = ! $actor->isPrimarySuperAdmin() && $user->id === $actor->id;
        $currentTargetRole = $user->role ?: ($user->is_admin ? 'admin' : 'operator');

        if (! $actor->isPrimarySuperAdmin()) {
            if ($isEditingSelfAsRegularAdmin && $request->filled('role') && $request->input('role') !== $currentTargetRole) {
                abort(403, 'Anda tidak dapat mengubah role akun Anda sendiri.');
            }

            if (! $isEditingSelfAsRegularAdmin && in_array($request->input('role'), ['admin', 'super_admin'], true)) {
                abort(403, 'Hanya Super Admin yang berhak mengubah role menjadi Admin atau Super Admin.');
            }
        }

        $allowedRoles = $actor->isPrimarySuperAdmin()
            ? ['operator', 'admin', 'super_admin']
            : ($isEditingSelfAsRegularAdmin ? [$currentTargetRole] : ['operator']);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'string', 'lowercase', 'email', 'max:255', Rule::unique(User::class)->ignore($user->id)],
            'password' => ['nullable', 'string', 'min:8'],
            'role' => [$isEditingSelfAsRegularAdmin ? 'sometimes' : 'required', 'string', Rule::in($allowedRoles)],
            'assigned_application_ids' => ['nullable', 'array'],
            'assigned_application_ids.*' => ['integer', 'exists:applications,id'],
        ]);

        $effectiveRole = $validated['role'] ?? $currentTargetRole;
        $isPrimarySuper = $effectiveRole === 'super_admin';
        $requestedAppIds = array_values(array_unique(array_map('intval', $validated['assigned_application_ids'] ?? [])));

        if (! $isPrimarySuper && ! $actor->hasAllApplicationAccess()) {
            $actorAppIds = array_map('intval', $actor->assigned_application_ids ?? []);
            if ($isEditingSelfAsRegularAdmin) {
                if (array_diff($requestedAppIds, $actorAppIds) !== []) {
                    abort(403, 'Anda hanya dapat menetapkan aplikasi yang menjadi hak akses Anda.');
                }

                $requestedAppIds = array_values(array_unique(array_map('intval', $user->assigned_application_ids ?? [])));
            } else {
                $existingOutOfScopeIds = array_diff(array_map('intval', $user->assigned_application_ids ?? []), $actorAppIds);
                if (array_diff($requestedAppIds, $actorAppIds) !== []) {
                    abort(403, 'Anda hanya dapat menetapkan aplikasi yang menjadi hak akses Anda.');
                }
                $requestedAppIds = array_values(array_unique(array_merge($requestedAppIds, $existingOutOfScopeIds)));
            }
        }

        $data = [
            'name' => $validated['name'],
            'email' => $validated['email'],
            'role' => $effectiveRole,
            'is_admin' => $effectiveRole !== 'operator',
            'assigned_application_ids' => $isPrimarySuper ? null : $requestedAppIds,
        ];

        if (! empty($validated['password'])) {
            $data['password'] = Hash::make($validated['password']);
        }

        $user->update($data);

        return back()->with('success', "Data pengguna '{$user->name}' berhasil diperbarui.");
    }

    /**
     * Remove the specified user.
     */
    public function destroy(Request $request, User $user): RedirectResponse
    {
        $actor = $request->user();
        abort_if(! $actor?->isSuperAdmin(), 403, 'Hanya Admin yang berhak menghapus pengguna.');

        if ($user->isPrimarySuperAdmin() && ! $actor->isPrimarySuperAdmin()) {
            abort(403, 'Hanya Super Admin yang berhak menghapus akun Super Admin.');
        }

        if (! $user->isVisibleTo($actor)) {
            abort(403, 'Anda tidak berhak menghapus pengguna dari admin lain atau aplikasi di luar cakupan Anda.');
        }

        if ($user->id === $actor->id) {
            return back()->with('error', 'Anda tidak dapat menghapus akun Anda sendiri.');
        }

        $userName = $user->name;
        $user->delete();

        return back()->with('success', "Pengguna '{$userName}' berhasil dihapus.");
    }
}
