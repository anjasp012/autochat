<?php

use App\Models\Application;
use App\Models\KnowledgeSource;
use App\Models\User;
use Database\Seeders\SuperAdminSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;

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
    $this->admin->update(['assigned_application_ids' => [$app->id]]);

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
    $this->admin->update(['assigned_application_ids' => [$app->id]]);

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
    $this->admin->update(['assigned_application_ids' => [$app->id]]);

    $response = $this->actingAs($this->admin)->from('/dashboard')->post("/admin/applications/{$app->id}/toggle-status");

    $response->assertRedirect('/dashboard');
    expect($app->fresh()->is_active)->toBeFalse();

    $this->actingAs($this->admin)->from('/dashboard')->post("/admin/applications/{$app->id}/toggle-status");
    expect($app->fresh()->is_active)->toBeTrue();
});

test('admin can switch current active application in session', function () {
    $app1 = Application::factory()->create(['app_id' => 'bot-one']);
    $app2 = Application::factory()->create(['app_id' => 'bot-two']);
    $this->admin->update(['assigned_application_ids' => [$app1->id, $app2->id]]);

    $response = $this->actingAs($this->admin)->from('/dashboard')->post('/admin/applications/switch-current', [
        'app_id' => 'bot-two',
    ]);

    $response->assertRedirect('/dashboard');
    $response->assertSessionHas('current_app_id', 'bot-two');
});

test('admin can delete an application', function () {
    $app = Application::factory()->create();
    $this->admin->update(['assigned_application_ids' => [$app->id]]);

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

test('super_admin can manage super_admin accounts while regular admin cannot create admin or super_admin', function () {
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
        ->assertForbidden();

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

test('super_admin can duplicate application with copied settings, cloned image files, new URIs, and knowledge base', function () {
    Storage::fake('public');

    $originalIconBytes = 'fake-png-icon-binary-bytes';
    Storage::disk('public')->put('app_media/source-bot/icon-original.png', $originalIconBytes);

    $base64BannerBytes = 'fake-webp-banner-binary-bytes';
    $dataUriBanner = 'data:image/webp;base64,'.base64_encode($base64BannerBytes);

    $source = Application::factory()->create([
        'name' => 'Lord August Official',
        'app_id' => 'lord-august',
        'description' => 'Bot layanan resmi.',
        'welcome_message' => 'Selamat datang di Lord August!',
        'system_prompt' => 'Jawab dengan sopan.',
        'temperature' => 0.65,
        'max_tokens' => 3000,
        'is_active' => true,
        'chat_settings' => [
            'bg_color' => '#101010',
            'header_color' => '#FFD200',
            'custom_icon_url' => '/storage/app_media/source-bot/icon-original.png',
            'banner_image_url' => $dataUriBanner,
            'favicon_url' => 'https://cdn.example.com/favicon.png',
            'selected_avatars' => ['/images/avatars/cs-1.png'],
            'canned_responses' => [
                ['id' => 'cr-1', 'shortcut' => 'halo', 'content' => 'Halo bosku!', 'scope' => 'shared'],
            ],
        ],
    ]);

    $kbSource = KnowledgeSource::create([
        'application_id' => $source->id,
        'url' => 'https://example.com/faq',
        'title' => 'FAQ Utama',
        'crawl_status' => 'completed',
        'total_chunks' => 1,
    ]);
    $kbSource->chunks()->create([
        'application_id' => $source->id,
        'content' => 'Minimal deposit adalah 10.000.',
        'metadata' => ['section' => 'deposit'],
    ]);

    $response = $this->actingAs($this->superAdmin)
        ->post("/admin/applications/{$source->id}/duplicate", [
            'name' => 'Lord August Mirror',
            'app_id' => 'lord-august-mirror',
        ]);

    $response->assertRedirect('/setting');
    $response->assertSessionHas('current_app_id', 'lord-august-mirror');

    $copy = Application::where('app_id', 'lord-august-mirror')->firstOrFail();

    expect($copy->id)->not->toBe($source->id);
    expect($copy->name)->toBe('Lord August Mirror');
    expect($copy->description)->toBe('Bot layanan resmi.');
    expect($copy->welcome_message)->toBe('Selamat datang di Lord August!');
    expect($copy->system_prompt)->toBe('Jawab dengan sopan.');
    expect($copy->temperature)->toBe(0.65);
    expect($copy->max_tokens)->toBe(3000);
    expect($copy->is_active)->toBeTrue();

    // Non-file settings & external URLs preserved accurately
    expect($copy->chat_settings['bg_color'])->toBe('#101010');
    expect($copy->chat_settings['header_color'])->toBe('#FFD200');
    expect($copy->chat_settings['favicon_url'])->toBe('https://cdn.example.com/favicon.png');
    expect($copy->chat_settings['selected_avatars'])->toBe(['/images/avatars/cs-1.png']);
    expect($copy->chat_settings['canned_responses'][0]['shortcut'])->toBe('halo');

    // Stored /storage image copied to a new file & URI with identical bytes
    $newIconUri = $copy->chat_settings['custom_icon_url'];
    expect($newIconUri)->not->toBe('/storage/app_media/source-bot/icon-original.png');
    expect($newIconUri)->toStartWith('/storage/app_media/lord-august-mirror/custom-icon-url-');
    expect($newIconUri)->toEndWith('.png');
    $newIconDiskPath = str_replace('/storage/', '', $newIconUri);
    Storage::disk('public')->assertExists($newIconDiskPath);
    expect(Storage::disk('public')->get($newIconDiskPath))->toBe($originalIconBytes);

    // Data URI banner materialized into a brand-new stored image file & URI with identical bytes
    $newBannerUri = $copy->chat_settings['banner_image_url'];
    expect($newBannerUri)->toStartWith('/storage/app_media/lord-august-mirror/banner-image-url-');
    expect($newBannerUri)->toEndWith('.webp');
    $newBannerDiskPath = str_replace('/storage/', '', $newBannerUri);
    Storage::disk('public')->assertExists($newBannerDiskPath);
    expect(Storage::disk('public')->get($newBannerDiskPath))->toBe($base64BannerBytes);

    // Knowledge base duplicated independently
    expect($copy->knowledgeSources()->count())->toBe(1);
    expect($copy->knowledgeChunks()->count())->toBe(1);
    expect($copy->knowledgeChunks()->first()->content)->toBe('Minimal deposit adalah 10.000.');
});

test('regular admin and operator cannot duplicate an application', function () {
    $source = Application::factory()->create(['app_id' => 'protected-bot']);
    $operator = User::factory()->create([
        'role' => 'operator',
        'is_admin' => false,
        'assigned_application_ids' => [$source->id],
    ]);

    $this->actingAs($this->admin)
        ->post("/admin/applications/{$source->id}/duplicate", [
            'name' => 'Blocked Copy',
            'app_id' => 'blocked-copy',
        ])
        ->assertForbidden();

    $this->actingAs($operator)
        ->post("/admin/applications/{$source->id}/duplicate")
        ->assertForbidden();

    $this->assertDatabaseMissing('applications', ['app_id' => 'blocked-copy']);
});

test('regular admin can only access assigned applications and receives forbidden for unassigned applications', function () {
    $assignedApp = Application::factory()->create(['app_id' => 'admin-assigned', 'name' => 'Assigned Bot', 'is_active' => true]);
    $unassignedApp = Application::factory()->create(['app_id' => 'admin-unassigned', 'name' => 'Unassigned Bot', 'is_active' => true]);

    $this->admin->update(['assigned_application_ids' => [$assignedApp->id]]);

    // Inertia shared apps & /setting stay scoped strictly to assignedApp
    $this->actingAs($this->admin)
        ->withSession(['current_app_id' => 'admin-unassigned'])
        ->get('/setting')
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('admin/settings/index')
            ->where('application.app_id', 'admin-assigned')
            ->has('allApplications', 1)
            ->where('allApplications.0.app_id', 'admin-assigned')
        );

    // Unassigned app actions are forbidden
    $this->actingAs($this->admin)->get("/admin/applications/{$unassignedApp->id}/edit")->assertForbidden();
    $this->actingAs($this->admin)->put("/admin/applications/{$unassignedApp->id}", [
        'name' => 'Should Fail',
        'app_id' => 'admin-unassigned',
        'system_prompt' => 'Prompt',
    ])->assertForbidden();
    $this->actingAs($this->admin)->post("/admin/applications/{$unassignedApp->id}/toggle-status")->assertForbidden();
    $this->actingAs($this->admin)->delete("/admin/applications/{$unassignedApp->id}")->assertForbidden();
    $this->actingAs($this->admin)->post('/admin/applications/switch-current', ['app_id' => 'admin-unassigned'])->assertForbidden();

    // Super Admin still sees and accesses all applications
    $this->actingAs($this->superAdmin)
        ->get('/setting')
        ->assertOk()
        ->assertInertia(fn ($page) => $page->has('allApplications', 2));
});

test('regular admin only sees self and same-scope operators while hiding peer admins, super_admin, and cross-app CS', function () {
    $assignedApp = Application::factory()->create(['app_id' => 'admin-scope-1', 'name' => 'Scope 1']);
    $unassignedApp = Application::factory()->create(['app_id' => 'admin-scope-2', 'name' => 'Scope 2']);

    $this->admin->update(['assigned_application_ids' => [$assignedApp->id]]);

    $peerAdmin = User::factory()->create([
        'name' => 'Peer Admin Same App',
        'role' => 'admin',
        'is_admin' => true,
        'assigned_application_ids' => [$assignedApp->id],
    ]);

    $sameScopeOperator = User::factory()->create([
        'name' => 'Operator Scope',
        'role' => 'operator',
        'is_admin' => false,
        'assigned_application_ids' => [$assignedApp->id],
    ]);

    $otherAppOperator = User::factory()->create([
        'name' => 'Operator Other App',
        'role' => 'operator',
        'is_admin' => false,
        'assigned_application_ids' => [$unassignedApp->id],
    ]);

    $multiAppOperator = User::factory()->create([
        'name' => 'Operator Multi App',
        'role' => 'operator',
        'is_admin' => false,
        'assigned_application_ids' => [$assignedApp->id, $unassignedApp->id],
    ]);

    $this->actingAs($this->admin)
        ->get('/settings/users')
        ->assertOk()
        ->assertInertia(function ($page) use ($assignedApp, $peerAdmin, $sameScopeOperator, $otherAppOperator, $multiAppOperator) {
            $page->component('settings/users')
                ->where('canManageSuperAdmin', false)
                ->has('applications', 1)
                ->where('applications.0.id', $assignedApp->id);

            $emails = collect($page->toArray()['props']['users'])->pluck('email')->all();
            expect($emails)->toContain($this->admin->email);
            expect($emails)->toContain($sameScopeOperator->email);
            expect($emails)->not->toContain($this->superAdmin->email);
            expect($emails)->not->toContain($peerAdmin->email);
            expect($emails)->not->toContain($otherAppOperator->email);
            expect($emails)->not->toContain($multiAppOperator->email);
        });

    // Regular admin cannot create a peer admin even within own assigned apps
    $this->actingAs($this->admin)
        ->post('/settings/users', [
            'name' => 'Peer Admin Candidate',
            'email' => 'peer-admin@example.com',
            'password' => 'password123',
            'role' => 'admin',
            'assigned_application_ids' => [$assignedApp->id],
        ])
        ->assertForbidden();

    // Regular admin cannot assign unassigned app IDs when creating an operator
    $this->actingAs($this->admin)
        ->post('/settings/users', [
            'name' => 'Out Scope Operator',
            'email' => 'out-scope-operator@example.com',
            'password' => 'password123',
            'role' => 'operator',
            'assigned_application_ids' => [$unassignedApp->id],
        ])
        ->assertForbidden();

    // Creating a scoped operator within own assigned apps succeeds
    $this->actingAs($this->admin)
        ->post('/settings/users', [
            'name' => 'Scoped Operator',
            'email' => 'scoped-operator@example.com',
            'password' => 'password123',
            'role' => 'operator',
            'assigned_application_ids' => [$assignedApp->id],
        ])
        ->assertRedirect();

    $createdOperator = User::where('email', 'scoped-operator@example.com')->firstOrFail();
    expect($createdOperator->role)->toBe('operator');
    expect($createdOperator->assigned_application_ids)->toBe([$assignedApp->id]);

    // Regular admin cannot update or delete hidden peer admin or cross-app CS accounts
    foreach ([$peerAdmin, $otherAppOperator, $multiAppOperator] as $hiddenTarget) {
        $this->actingAs($this->admin)
            ->put("/settings/users/{$hiddenTarget->id}", [
                'name' => 'Tampered User',
                'email' => $hiddenTarget->email,
                'role' => 'operator',
                'assigned_application_ids' => [$assignedApp->id],
            ])
            ->assertForbidden();

        $this->actingAs($this->admin)
            ->delete("/settings/users/{$hiddenTarget->id}")
            ->assertForbidden();
    }

    // Regular admin cannot promote same-scope operator to admin or escalate self role
    $this->actingAs($this->admin)
        ->put("/settings/users/{$sameScopeOperator->id}", [
            'name' => $sameScopeOperator->name,
            'email' => $sameScopeOperator->email,
            'role' => 'admin',
            'assigned_application_ids' => [$assignedApp->id],
        ])
        ->assertForbidden();

    $this->actingAs($this->admin)
        ->put("/settings/users/{$this->admin->id}", [
            'name' => 'Updated Self Admin',
            'email' => $this->admin->email,
            'role' => 'super_admin',
            'assigned_application_ids' => [$assignedApp->id],
        ])
        ->assertForbidden();

    // Regular admin can update own name/email while keeping own role and assigned apps intact
    $this->actingAs($this->admin)
        ->put("/settings/users/{$this->admin->id}", [
            'name' => 'Updated Self Admin',
            'email' => $this->admin->email,
            'role' => 'admin',
            'assigned_application_ids' => [$assignedApp->id],
        ])
        ->assertRedirect();

    expect($this->admin->fresh()->name)->toBe('Updated Self Admin');
    expect($this->admin->fresh()->role)->toBe('admin');
    expect($this->admin->fresh()->assigned_application_ids)->toBe([$assignedApp->id]);

    // Super Admin sees all users including peer admin, super_admin, and cross-app operators
    $this->actingAs($this->superAdmin)
        ->get('/settings/users')
        ->assertOk()
        ->assertInertia(function ($page) use ($peerAdmin, $otherAppOperator, $multiAppOperator) {
            $page->where('canManageSuperAdmin', true)
                ->has('applications', 2);

            $emails = collect($page->toArray()['props']['users'])->pluck('email')->all();
            expect($emails)->toContain($this->superAdmin->email);
            expect($emails)->toContain($this->admin->email);
            expect($emails)->toContain($peerAdmin->email);
            expect($emails)->toContain($otherAppOperator->email);
            expect($emails)->toContain($multiAppOperator->email);
        });
});

test('regular admin conversation agent filter hides peer admins and cross-app CS', function () {
    $assignedApp = Application::factory()->create(['app_id' => 'conv-scope-1', 'name' => 'Conv Scope 1']);
    $otherApp = Application::factory()->create(['app_id' => 'conv-scope-2', 'name' => 'Conv Scope 2']);

    $this->admin->update(['assigned_application_ids' => [$assignedApp->id]]);

    $peerAdmin = User::factory()->create([
        'name' => 'Peer Conv Admin',
        'role' => 'admin',
        'is_admin' => true,
        'assigned_application_ids' => [$assignedApp->id],
    ]);

    $sameScopeCs = User::factory()->create([
        'name' => 'Same Scope CS',
        'role' => 'operator',
        'is_admin' => false,
        'assigned_application_ids' => [$assignedApp->id],
    ]);

    $crossAppCs = User::factory()->create([
        'name' => 'Cross App CS',
        'role' => 'operator',
        'is_admin' => false,
        'assigned_application_ids' => [$assignedApp->id, $otherApp->id],
    ]);

    $this->actingAs($this->admin)
        ->withSession(['admin_current_app_id' => $assignedApp->app_id])
        ->get('/conversations')
        ->assertOk()
        ->assertInertia(function ($page) use ($sameScopeCs, $peerAdmin, $crossAppCs) {
            $agentIds = collect($page->toArray()['props']['agents'])->pluck('id')->all();

            expect($agentIds)->toContain((string) $this->admin->id);
            expect($agentIds)->toContain((string) $sameScopeCs->id);
            expect($agentIds)->not->toContain((string) $this->superAdmin->id);
            expect($agentIds)->not->toContain((string) $peerAdmin->id);
            expect($agentIds)->not->toContain((string) $crossAppCs->id);
        });
});

test('admin can customize 4 CS bot profiles and duplicator clones custom CS photos cleanly', function () {
    Storage::fake('public');

    $app = Application::factory()->create([
        'app_id' => 'cs-profile-bot',
        'name' => 'CS Profile Bot',
        'system_prompt' => 'Prompt CS.',
        'is_active' => true,
    ]);
    $this->admin->update(['assigned_application_ids' => [$app->id]]);

    $customAvatarBytes = 'custom-cs-1-avatar-png-bytes';
    $customAvatarDataUri = 'data:image/png;base64,'.base64_encode($customAvatarBytes);

    $profiles = [
        ['id' => 'cs1', 'name' => 'Clarissa', 'url' => $customAvatarDataUri],
        ['id' => 'cs2', 'name' => 'Maya', 'url' => '/images/avatars/cs-2.png'],
        ['id' => 'cs3', 'name' => 'Rika', 'url' => '/images/avatars/cs-3.png'],
        ['id' => 'cs4', 'name' => 'Laras', 'url' => '/images/avatars/cs-4.png'],
    ];

    $this->actingAs($this->admin)
        ->from('/setting')
        ->put("/admin/applications/{$app->id}", [
            'name' => 'CS Profile Bot',
            'app_id' => 'cs-profile-bot',
            'system_prompt' => 'Prompt CS.',
            'is_active' => true,
            'chat_settings' => [
                'cs_profiles' => $profiles,
                'selected_avatars' => [$customAvatarDataUri, '/images/avatars/cs-2.png'],
            ],
        ])
        ->assertRedirect('/setting');

    $saved = $app->fresh();
    expect($saved->chat_settings['cs_profiles'][0]['name'])->toBe('Clarissa');
    expect($saved->chat_settings['cs_profiles'][1]['name'])->toBe('Maya');

    $this->actingAs($this->superAdmin)
        ->post("/admin/applications/{$saved->id}/duplicate", [
            'name' => 'CS Profile Bot Clone',
            'app_id' => 'cs-profile-bot-clone',
        ])
        ->assertRedirect('/setting');

    $cloned = Application::where('app_id', 'cs-profile-bot-clone')->firstOrFail();
    $clonedAvatarUri = $cloned->chat_settings['cs_profiles'][0]['url'];

    expect($cloned->chat_settings['cs_profiles'][0]['name'])->toBe('Clarissa');
    expect($clonedAvatarUri)->toStartWith('/storage/app_media/cs-profile-bot-clone/cs-profile-0-');
    expect($cloned->chat_settings['selected_avatars'][0])->toBe($clonedAvatarUri);
    expect($cloned->chat_settings['selected_avatars'][1])->toBe('/images/avatars/cs-2.png');

    Storage::disk('public')->assertExists(str_replace('/storage/', '', $clonedAvatarUri));
    expect(Storage::disk('public')->get(str_replace('/storage/', '', $clonedAvatarUri)))->toBe($customAvatarBytes);
});

test('only super_admin can switch per-application theme in database while regular admin cannot', function () {
    $app1 = Application::factory()->create([
        'app_id' => 'theme-app-1',
        'name' => 'Theme App 1',
        'system_prompt' => 'Prompt theme 1.',
        'theme' => 'split',
        'is_active' => true,
    ]);
    $app2 = Application::factory()->create([
        'app_id' => 'theme-app-2',
        'name' => 'Theme App 2',
        'system_prompt' => 'Prompt theme 2.',
        'theme' => 'split',
        'is_active' => true,
    ]);
    $this->admin->update(['assigned_application_ids' => [$app1->id, $app2->id]]);

    // Regular admin sees canManageTheme = false and cannot alter theme or layout_model
    $this->actingAs($this->admin)
        ->withSession(['current_app_id' => $app2->app_id])
        ->get('/setting')
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->where('canManageTheme', false)
            ->where('application.theme', 'split')
        );

    $this->actingAs($this->admin)
        ->from('/setting')
        ->put("/admin/applications/{$app2->id}", [
            'name' => 'Theme App 2',
            'app_id' => 'theme-app-2',
            'system_prompt' => 'Prompt theme 2.',
            'theme' => 'centered',
            'is_active' => true,
        ])
        ->assertForbidden();

    $this->actingAs($this->admin)
        ->from('/setting')
        ->put("/admin/applications/{$app2->id}", [
            'name' => 'Theme App 2',
            'app_id' => 'theme-app-2',
            'system_prompt' => 'Prompt theme 2.',
            'is_active' => true,
            'chat_settings' => [
                'layout_model' => 'centered',
            ],
        ])
        ->assertForbidden();

    // Regular admin updating other settings while keeping existing theme succeeds
    $this->actingAs($this->admin)
        ->from('/setting')
        ->put("/admin/applications/{$app2->id}", [
            'name' => 'Theme App 2 Updated',
            'app_id' => 'theme-app-2',
            'system_prompt' => 'Prompt theme 2.',
            'theme' => 'split',
            'is_active' => true,
        ])
        ->assertRedirect('/setting');

    expect($app2->fresh()->theme)->toBe('split');

    // Invalid theme fails validation for super_admin
    $this->actingAs($this->superAdmin)
        ->from('/setting')
        ->put("/admin/applications/{$app2->id}", [
            'name' => 'Theme App 2 Updated',
            'app_id' => 'theme-app-2',
            'system_prompt' => 'Prompt theme 2.',
            'theme' => 'invalid_layout',
            'is_active' => true,
        ])
        ->assertSessionHasErrors('theme');

    // Super admin sees canManageTheme = true and switches App 2 to 'centered' while App 1 stays 'split'
    $this->actingAs($this->superAdmin)
        ->withSession(['current_app_id' => $app2->app_id])
        ->get('/setting')
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->where('canManageTheme', true)
            ->where('application.theme', 'split')
        );

    $this->actingAs($this->superAdmin)
        ->from('/setting')
        ->put("/admin/applications/{$app2->id}", [
            'name' => 'Theme App 2 Updated',
            'app_id' => 'theme-app-2',
            'system_prompt' => 'Prompt theme 2.',
            'theme' => 'centered',
            'is_active' => true,
            'chat_settings' => [
                'bg_color' => '#EEF2FF',
            ],
        ])
        ->assertRedirect('/setting');

    expect($app1->fresh()->theme)->toBe('split');
    expect($app2->fresh()->theme)->toBe('centered');

    // Each app renders its own theme on public chat
    $this->get("/chat/{$app1->app_id}")
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('chat/show')
            ->where('application.theme', 'split')
        );

    $this->get("/chat/{$app2->app_id}")
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('chat/show')
            ->where('application.theme', 'centered')
        );

    // Duplicating App 2 preserves its database theme
    $this->actingAs($this->superAdmin)
        ->post("/admin/applications/{$app2->id}/duplicate", [
            'name' => 'Theme App 2 Clone',
            'app_id' => 'theme-app-2-clone',
        ])
        ->assertRedirect('/setting');

    $cloned = Application::where('app_id', 'theme-app-2-clone')->firstOrFail();
    expect($cloned->theme)->toBe('centered');
});
