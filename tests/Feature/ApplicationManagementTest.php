<?php

use App\Models\Application;
use App\Models\User;
use Database\Seeders\SuperAdminSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->admin = User::factory()->create([
        'role' => 'admin',
        'is_admin' => true,
    ]);

    $this->superAdmin = User::factory()->create([
        'role' => 'super_admin',
        'is_admin' => true,
    ]);
});

test('unauthenticated users are redirected from applications list', function () {
    $response = $this->get('/admin/applications');
    $response->assertRedirect('/login');
});

test('admin accessing applications index is redirected to dashboard', function () {
    $response = $this->actingAs($this->admin)->get('/admin/applications');
    $response->assertRedirect('/dashboard');
});

test('admin can view bot setting page', function () {
    $app = Application::factory()->create([
        'app_id' => 'support-bot',
        'is_active' => true,
    ]);

    $response = $this->actingAs($this->admin)
        ->withSession(['current_app_id' => 'support-bot'])
        ->get('/setting');

    $response->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('admin/settings/index')
            ->where('application.app_id', 'support-bot')
        );
});

test('super_admin can view create form and create a new application', function () {
    $this->actingAs($this->superAdmin)
        ->get('/applications/create')
        ->assertOk()
        ->assertInertia(fn ($page) => $page->component('admin/applications/create'));

    $response = $this->actingAs($this->superAdmin)->post('/admin/applications', [
        'name' => 'Marketing AI Bot',
        'app_id' => 'marketing-bot',
        'description' => 'Bot untuk konten marketing.',
        'system_prompt' => 'Anda adalah ahli pemasaran.',
        'model' => 'openai/gpt-oss-120b',
        'temperature' => 0.8,
        'max_tokens' => 2048,
        'is_active' => true,
    ]);

    $response->assertRedirect('/dashboard');
    $response->assertSessionHas('current_app_id', 'marketing-bot');

    $this->assertDatabaseHas('applications', [
        'app_id' => 'marketing-bot',
        'name' => 'Marketing AI Bot',
        'temperature' => 0.8,
    ]);
});

test('regular admin cannot access create application page or create a new application', function () {
    $this->actingAs($this->admin)->get('/applications/create')->assertForbidden();
    $this->actingAs($this->admin)->get('/admin/applications/create')->assertForbidden();

    $payload = [
        'name' => 'Unauthorized App',
        'app_id' => 'unauthorized-app',
        'system_prompt' => 'Prompt',
    ];

    $this->actingAs($this->admin)->post('/applications', $payload)->assertForbidden();
    $this->actingAs($this->admin)->post('/admin/applications', $payload)->assertForbidden();

    $this->assertDatabaseMissing('applications', ['app_id' => 'unauthorized-app']);
});

test('creating application with duplicate app_id fails validation', function () {
    Application::factory()->create(['app_id' => 'existing-bot']);

    $response = $this->actingAs($this->superAdmin)->post('/admin/applications', [
        'name' => 'Duplicate Bot',
        'app_id' => 'existing-bot',
        'system_prompt' => 'Prompt',
        'model' => 'openai/gpt-oss-120b',
        'temperature' => 0.7,
        'max_tokens' => 2048,
        'is_active' => true,
    ]);

    $response->assertSessionHasErrors(['app_id']);
});

test('admin can update an application', function () {
    $app = Application::factory()->create([
        'name' => 'Old Name',
        'app_id' => 'old-slug',
    ]);

    $response = $this->actingAs($this->admin)
        ->from("/admin/applications/{$app->id}/edit")
        ->put("/admin/applications/{$app->id}", [
            'name' => 'New Name',
            'app_id' => 'old-slug',
            'system_prompt' => 'Updated prompt',
            'model' => 'openai/gpt-oss-120b',
            'temperature' => 0.5,
            'max_tokens' => 1024,
            'is_active' => false,
        ]);

    $response->assertRedirect("/admin/applications/{$app->id}/edit");

    $this->assertDatabaseHas('applications', [
        'id' => $app->id,
        'name' => 'New Name',
        'is_active' => false,
        'temperature' => 0.5,
    ]);
});

test('admin can toggle application active status', function () {
    $app = Application::factory()->create(['is_active' => true]);

    $response = $this->actingAs($this->admin)->from('/dashboard')->post("/admin/applications/{$app->id}/toggle-status");

    $response->assertRedirect('/dashboard');
    expect($app->fresh()->is_active)->toBeFalse();

    $this->actingAs($this->admin)->from('/dashboard')->post("/admin/applications/{$app->id}/toggle-status");
    expect($app->fresh()->is_active)->toBeTrue();
});

test('admin can switch current active application in session', function () {
    $app1 = Application::factory()->create(['app_id' => 'bot-one']);
    $app2 = Application::factory()->create(['app_id' => 'bot-two']);

    $response = $this->actingAs($this->admin)->from('/dashboard')->post('/admin/applications/switch-current', [
        'app_id' => 'bot-two',
    ]);

    $response->assertRedirect('/dashboard');
    $response->assertSessionHas('current_app_id', 'bot-two');
});

test('admin can delete an application', function () {
    $app = Application::factory()->create();

    $response = $this->actingAs($this->admin)->delete("/admin/applications/{$app->id}");

    $response->assertRedirect('/dashboard');
    $this->assertDatabaseMissing('applications', ['id' => $app->id]);
});

test('operator can view bot setting page for assigned application', function () {
    $app = Application::factory()->create([
        'app_id' => 'cs-assigned-bot',
        'is_active' => true,
    ]);
    $operator = User::factory()->create([
        'role' => 'operator',
        'is_admin' => false,
        'assigned_application_ids' => [$app->id],
    ]);

    $response = $this->actingAs($operator)->get('/setting');

    $response->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('admin/settings/index')
            ->where('application.app_id', 'cs-assigned-bot')
        );
});

test('operator without assigned applications receives forbidden on bot setting page', function () {
    Application::factory()->create(['app_id' => 'unassigned-bot']);
    $operator = User::factory()->create([
        'role' => 'operator',
        'is_admin' => false,
        'assigned_application_ids' => [],
    ]);

    $this->actingAs($operator)
        ->get('/setting')
        ->assertForbidden();
});

test('operator can only update automate canned responses and cannot alter other bot settings', function () {
    $app = Application::factory()->create([
        'name' => 'Original Bot',
        'app_id' => 'original-bot',
        'system_prompt' => 'Prompt asli tetap aman.',
        'model' => 'openai/gpt-oss-120b',
        'is_active' => true,
        'chat_settings' => [
            'bg_color' => '#112233',
            'welcome_opening' => 'Selamat datang original',
            'canned_responses' => [
                [
                    'id' => 'cr-old',
                    'shortcut' => 'lama',
                    'content' => 'Pesan lama',
                    'scope' => 'shared',
                ],
            ],
        ],
    ]);

    $operator = User::factory()->create([
        'role' => 'operator',
        'is_admin' => false,
        'assigned_application_ids' => [$app->id],
    ]);

    $response = $this->actingAs($operator)
        ->from('/setting')
        ->put("/applications/{$app->id}", [
            'name' => 'Hacked Name',
            'app_id' => 'hacked-slug',
            'system_prompt' => 'Prompt diubah operator',
            'is_active' => false,
            'chat_settings' => [
                'bg_color' => '#ff0000',
                'canned_responses' => [
                    [
                        'id' => 'cr-new',
                        'shortcut' => '#PromoBaru',
                        'content' => 'Info promo terbaru hari ini.',
                        'scope' => 'shared',
                    ],
                ],
            ],
        ]);

    $response->assertRedirect('/setting');

    $fresh = $app->fresh();
    expect($fresh->name)->toBe('Original Bot');
    expect($fresh->app_id)->toBe('original-bot');
    expect($fresh->system_prompt)->toBe('Prompt asli tetap aman.');
    expect($fresh->is_active)->toBeTrue();
    expect($fresh->chat_settings['bg_color'])->toBe('#112233');
    expect($fresh->chat_settings['welcome_opening'])->toBe('Selamat datang original');
    expect($fresh->chat_settings['canned_responses'])->toHaveCount(1);
    expect($fresh->chat_settings['canned_responses'][0]['shortcut'])->toBe('promobaru');
    expect($fresh->chat_settings['canned_responses'][0]['content'])->toBe('Info promo terbaru hari ini.');
});

test('operator cannot update unassigned application or create delete or toggle applications', function () {
    $assignedApp = Application::factory()->create(['app_id' => 'assigned-app']);
    $otherApp = Application::factory()->create(['app_id' => 'other-app', 'is_active' => true]);
    $operator = User::factory()->create([
        'role' => 'operator',
        'is_admin' => false,
        'assigned_application_ids' => [$assignedApp->id],
    ]);

    $this->actingAs($operator)
        ->put("/applications/{$otherApp->id}", [
            'chat_settings' => [
                'canned_responses' => [],
            ],
        ])
        ->assertForbidden();

    $this->actingAs($operator)
        ->post('/admin/applications', [
            'name' => 'New App',
            'app_id' => 'new-app',
            'system_prompt' => 'Prompt',
        ])
        ->assertForbidden();

    $this->actingAs($operator)
        ->post("/admin/applications/{$assignedApp->id}/toggle-status")
        ->assertForbidden();

    $this->actingAs($operator)
        ->delete("/admin/applications/{$assignedApp->id}")
        ->assertForbidden();

    expect($otherApp->fresh()->is_active)->toBeTrue();
    $this->assertDatabaseHas('applications', ['id' => $assignedApp->id]);
});

test('operator can save automate canned responses even when legacy items have numeric id or non-standard scope', function () {
    $app = Application::factory()->create([
        'app_id' => 'legacy-canned-app',
    ]);

    $operator = User::factory()->create([
        'role' => 'operator',
        'is_admin' => false,
        'assigned_application_ids' => [$app->id],
    ]);

    $response = $this->actingAs($operator)
        ->from('/setting')
        ->put("/admin/applications/{$app->id}", [
            'chat_settings' => [
                'canned_responses' => [
                    [
                        'id' => 101,
                        'shortcut' => '###HaloBos',
                        'content' => 'Halo bosku, ada yang bisa dibantu?',
                        'scope' => 'team',
                        'created_by' => str_repeat('CS-', 50),
                        'updated_at' => 20261129,
                    ],
                ],
            ],
        ]);

    $response->assertRedirect('/setting');
    $response->assertSessionHasNoErrors();

    $saved = $app->fresh()->chat_settings['canned_responses'];
    expect($saved)->toHaveCount(1);
    expect($saved[0]['id'])->toBe('101');
    expect($saved[0]['shortcut'])->toBe('halobos');
    expect($saved[0]['scope'])->toBe('shared');
});

test('operator submitting empty or hash-only automate shortcut fails validation', function () {
    $app = Application::factory()->create([
        'app_id' => 'invalid-canned-app',
    ]);

    $operator = User::factory()->create([
        'role' => 'operator',
        'is_admin' => false,
        'assigned_application_ids' => [$app->id],
    ]);

    $response = $this->actingAs($operator)
        ->from('/setting')
        ->put("/admin/applications/{$app->id}", [
            'chat_settings' => [
                'canned_responses' => [
                    [
                        'id' => 'cr-1',
                        'shortcut' => '### ',
                        'content' => 'Isi pesan',
                    ],
                ],
            ],
        ]);

    $response->assertRedirect('/setting');
    $response->assertSessionHasErrors(['chat_settings.canned_responses.0.shortcut']);
});

test('super_admin can manage super_admin accounts while regular admin can only manage admin and operator', function () {
    $this->actingAs($this->admin)
        ->get('/settings/users')
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('settings/users')
            ->where('canManageSuperAdmin', false)
        );

    $this->actingAs($this->admin)
        ->post('/settings/users', [
            'name' => 'Illegal Super',
            'email' => 'illegal@example.com',
            'password' => 'password123',
            'role' => 'super_admin',
        ])
        ->assertSessionHasErrors(['role']);

    $this->actingAs($this->admin)
        ->put("/settings/users/{$this->superAdmin->id}", [
            'name' => 'Hacked Name',
            'email' => $this->superAdmin->email,
            'role' => 'operator',
        ])
        ->assertForbidden();

    $this->actingAs($this->admin)
        ->delete("/settings/users/{$this->superAdmin->id}")
        ->assertForbidden();

    $this->actingAs($this->superAdmin)
        ->get('/settings/users')
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('settings/users')
            ->where('canManageSuperAdmin', true)
        );

    $this->actingAs($this->superAdmin)
        ->post('/settings/users', [
            'name' => 'Second Super Admin',
            'email' => 'super2@example.com',
            'password' => 'password123',
            'role' => 'super_admin',
        ])
        ->assertRedirect();

    $this->assertDatabaseHas('users', [
        'email' => 'super2@example.com',
        'role' => 'super_admin',
        'is_admin' => true,
    ]);
});

test('SuperAdminSeeder creates default super_admin user cleanly', function () {
    $this->seed(SuperAdminSeeder::class);

    $seeded = User::where('email', 'superadmin@autochat.local')->firstOrFail();

    expect($seeded->role)->toBe('super_admin');
    expect($seeded->is_admin)->toBeTrue();
    expect($seeded->canCreateApplications())->toBeTrue();
    expect($this->admin->canCreateApplications())->toBeFalse();
});
