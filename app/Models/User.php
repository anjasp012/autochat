<?php

namespace App\Models;

use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property string $name
 * @property string $email
 * @property Carbon|null $email_verified_at
 * @property string $password
 * @property bool $is_admin
 * @property string $role
 * @property array|null $assigned_application_ids
 * @property string|null $two_factor_secret
 * @property string|null $two_factor_recovery_codes
 * @property Carbon|null $two_factor_confirmed_at
 * @property string|null $remember_token
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
#[Fillable(['name', 'email', 'password', 'is_admin', 'role', 'assigned_application_ids'])]
#[Hidden(['password', 'two_factor_secret', 'two_factor_recovery_codes', 'remember_token'])]
class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, Notifiable;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'is_admin' => 'boolean',
            'assigned_application_ids' => 'array',
        ];
    }

    /**
     * Determine whether the user is an admin with full operational access (Admin or Super Admin).
     */
    public function isSuperAdmin(): bool
    {
        return $this->role === 'admin' || $this->role === 'super_admin' || ($this->is_admin && empty($this->role));
    }

    /**
     * Determine whether the user holds the top-level Super Admin role.
     */
    public function isPrimarySuperAdmin(): bool
    {
        return $this->role === 'super_admin';
    }

    /**
     * Determine whether the user is allowed to create new chatbot applications.
     */
    public function canCreateApplications(): bool
    {
        return $this->isPrimarySuperAdmin();
    }

    /**
     * Determine whether the user can access all applications without explicit assignment.
     */
    public function hasAllApplicationAccess(): bool
    {
        return $this->isPrimarySuperAdmin();
    }

    /**
     * Determine whether the user is a staff / operator.
     */
    public function isOperator(): bool
    {
        return $this->role === 'operator';
    }

    /**
     * Determine whether the user can access a specific application ID.
     */
    public function canAccessApplication(int $applicationId): bool
    {
        if ($this->hasAllApplicationAccess()) {
            return true;
        }

        if (empty($this->assigned_application_ids)) {
            return false;
        }

        return in_array($applicationId, $this->assigned_application_ids, false);
    }

    /**
     * Determine whether this user should be visible to the given acting user.
     */
    public function isVisibleTo(self $actor): bool
    {
        if ($actor->isPrimarySuperAdmin()) {
            return true;
        }

        if ($this->id === $actor->id) {
            return true;
        }

        if ($this->isSuperAdmin()) {
            return false;
        }

        $actorAppIds = array_map('intval', $actor->assigned_application_ids ?? []);
        $targetAppIds = array_map('intval', $this->assigned_application_ids ?? []);

        return array_diff($targetAppIds, $actorAppIds) === [];
    }
}
