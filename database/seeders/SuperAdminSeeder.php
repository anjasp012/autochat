<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class SuperAdminSeeder extends Seeder
{
    /**
     * Seed the default Super Admin account that manages applications.
     */
    public function run(): void
    {
        User::updateOrCreate(
            ['email' => 'superadmin@autochat.local'],
            [
                'name' => 'Super Admin',
                'password' => Hash::make('password123'),
                'role' => 'super_admin',
                'is_admin' => true,
                'assigned_application_ids' => null,
                'email_verified_at' => now(),
            ]
        );
    }
}
