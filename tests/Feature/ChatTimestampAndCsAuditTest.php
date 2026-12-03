<?php

use App\Events\MessageSent;
use App\Models\Application;
use App\Models\Conversation;
use App\Models\Message;
use App\Models\User;
use App\Support\WibDate;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;

test('WibDate formats UTC timestamps into Indonesian day date and WIB timezone', function () {
    $utcInstant = Carbon::parse('2026-12-01T06:48:00Z');

    expect(WibDate::formatDateTime($utcInstant))
        ->toBe('Selasa, 01 Des 2026 • 13:48 WIB');

    expect(WibDate::formatCompact($utcInstant))
        ->toBe('Sel, 01 Des • 13:48 WIB');
});

test('public chat send and session endpoints return WIB timestamps without exposing real CS names', function () {
    $application = Application::factory()->create([
        'app_id' => 'live-wib-app',
        'name' => 'App WIB',
        'is_active' => true,
        'system_prompt' => 'Jawab singkat.',
    ]);

    Http::fake([
        '*chat/completions' => Http::response([
            'choices' => [
                ['message' => ['role' => 'assistant', 'content' => 'Halo, ada yang bisa dibantu?']],
            ],
        ], 200),
    ]);

    $uuid = (string) Str::uuid();

    $sendResponse = $this->postJson("/chat/{$application->app_id}/send", [
        'uuid' => $uuid,
        'message' => 'Halo min, cek jam berapa ini?',
    ]);

    $wibPattern = '/^(Minggu|Senin|Selasa|Rabu|Kamis|Jumat|Sabtu), \d{2} (Jan|Feb|Mar|Apr|Mei|Jun|Jul|Agu|Sep|Okt|Nov|Des) \d{4} • \d{2}:\d{2} WIB$/';

    $sendResponse->assertOk();
    expect($sendResponse->json('user_message.created_at'))->toMatch($wibPattern);
    expect($sendResponse->json('assistant_message.created_at'))->toMatch($wibPattern);

    $csAgent = User::factory()->create([
        'name' => 'Rina Kartika',
        'role' => 'cs',
        'is_admin' => false,
        'assigned_application_ids' => [$application->id],
    ]);

    $conversation = Conversation::where('uuid', $uuid)->firstOrFail();

    $this->actingAs($csAgent)
        ->post("/conversations/{$conversation->uuid}/takeover")
        ->assertRedirect();

    $this->actingAs($csAgent)
        ->postJson("/conversations/{$conversation->uuid}/reply", [
            'message' => 'Halo, saya siap membantu.',
        ])
        ->assertOk()
        ->assertJsonPath('message.sender_name', 'Rina Kartika');

    $sessionResponse = $this->getJson("/chat/{$application->app_id}/session/{$uuid}");
    $sessionResponse->assertOk();

    $messages = collect($sessionResponse->json('messages'));
    expect($messages)->not->toBeEmpty();

    foreach ($messages as $msg) {
        expect($msg['created_at'])->toMatch($wibPattern);
        expect($msg['created_at'])->not->toContain('T');
        expect($msg)->not->toHaveKey('sender_name');
    }

    $takeoverNotice = $messages->firstWhere('role', 'system');
    expect($takeoverNotice)->not->toBeNull();
    expect($takeoverNotice['content'])->toBe('Percakapan telah diambil alih oleh Admin CS.');
    expect($takeoverNotice['content'])->not->toContain('Rina Kartika');
});

test('admin CS takeover and replies preserve real CS identity for audit across handoffs and broadcasts', function () {
    $application = Application::factory()->create([
        'app_id' => 'audit-cs-app',
        'name' => 'Audit App',
        'is_active' => true,
    ]);

    $csOne = User::factory()->create([
        'name' => 'Budi Santoso',
        'role' => 'cs',
        'is_admin' => false,
        'assigned_application_ids' => [$application->id],
    ]);

    $superAdmin = User::factory()->create([
        'name' => 'Supervisor Audit',
        'role' => 'super_admin',
        'is_admin' => true,
    ]);

    $conversation = Conversation::factory()->create([
        'application_id' => $application->id,
        'is_taken_over' => false,
    ]);

    $this->actingAs($csOne)
        ->post("/conversations/{$conversation->uuid}/takeover")
        ->assertRedirect();

    $this->assertDatabaseHas('messages', [
        'conversation_id' => $conversation->id,
        'role' => 'system',
        'user_id' => $csOne->id,
        'sender_name' => 'Budi Santoso',
        'content' => 'Percakapan telah diambil alih oleh Admin CS.',
    ]);

    $replyResponse = $this->actingAs($csOne)
        ->postJson("/conversations/{$conversation->uuid}/reply", [
            'message' => 'Deposit Anda sedang saya proses.',
        ]);

    $replyResponse->assertOk()
        ->assertJsonPath('message.sender_name', 'Budi Santoso');

    expect($replyResponse->json('message.created_at'))->toContain('WIB');

    // Broadcast payload should also carry WIB datetime and real CS sender name
    $adminMessage = Message::where('conversation_id', $conversation->id)
        ->where('role', 'admin')
        ->firstOrFail();

    $broadcast = (new MessageSent($adminMessage))->broadcastWith();
    expect($broadcast['sender_name'])->toBe('Budi Santoso');
    expect($broadcast['created_at'])->toContain('WIB');

    // Release takeover back to AI and verify sender name stays intact for audit
    $this->actingAs($csOne)
        ->post("/conversations/{$conversation->uuid}/release-takeover")
        ->assertRedirect();

    $this->assertDatabaseHas('messages', [
        'conversation_id' => $conversation->id,
        'role' => 'system',
        'user_id' => $csOne->id,
        'sender_name' => 'Budi Santoso',
        'content' => 'Percakapan telah dialihkan kembali ke asisten otomatis.',
    ]);

    // Auditor fetches conversation messages JSON & Inertia detail page
    $this->actingAs($superAdmin)
        ->getJson("/conversations/{$conversation->uuid}/messages")
        ->assertOk()
        ->assertJsonPath('messages.0.sender_name', 'Budi Santoso')
        ->assertJsonPath('messages.1.sender_name', 'Budi Santoso');

    $this->actingAs($superAdmin)
        ->get("/conversations/{$conversation->uuid}")
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('admin/conversations/index')
            ->where('activeConversation.messages.1.sender_name', 'Budi Santoso')
        );
});

test('ended conversations track completing CS agent and filter by agent select', function () {
    $application = Application::factory()->create([
        'app_id' => 'filter-cs-app',
        'name' => 'Filter CS App',
        'is_active' => true,
    ]);

    $csBudi = User::factory()->create([
        'name' => 'Budi CS',
        'role' => 'cs',
        'is_admin' => false,
        'assigned_application_ids' => [$application->id],
    ]);

    $csSari = User::factory()->create([
        'name' => 'Sari CS',
        'role' => 'cs',
        'is_admin' => false,
        'assigned_application_ids' => [$application->id],
    ]);

    $superAdmin = User::factory()->create([
        'name' => 'Admin Audit',
        'role' => 'super_admin',
        'is_admin' => true,
    ]);

    $convBudi = Conversation::factory()->create([
        'application_id' => $application->id,
        'user_identifier' => 'player_budi',
    ]);
    $this->actingAs($csBudi)->post("/conversations/{$convBudi->uuid}/takeover")->assertRedirect();
    $this->actingAs($csBudi)->post("/conversations/{$convBudi->uuid}/complete")->assertRedirect();

    $convSari = Conversation::factory()->create([
        'application_id' => $application->id,
        'user_identifier' => 'player_sari',
    ]);
    $this->actingAs($csSari)->post("/conversations/{$convSari->uuid}/takeover")->assertRedirect();
    $this->actingAs($csSari)->post("/conversations/{$convSari->uuid}/complete")->assertRedirect();

    $convBot = Conversation::factory()->create([
        'application_id' => $application->id,
        'user_identifier' => 'player_bot',
        'ended_reason' => 'timeout',
        'ended_at' => now(),
    ]);
    $convBot->messages()->create([
        'role' => 'assistant',
        'content' => 'Dijawab oleh AI.',
    ]);

    $this->assertDatabaseHas('conversations', [
        'id' => $convBudi->id,
        'ended_reason' => 'admin',
        'ended_by' => $csBudi->id,
    ]);

    // Filter Chat Selesai by Budi CS
    $this->actingAs($superAdmin)
        ->withSession(['current_app_id' => 'filter-cs-app'])
        ->get("/conversations?status=ended&agent={$csBudi->id}")
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('admin/conversations/index')
            ->where('filters.agent', (string) $csBudi->id)
            ->has('agents', 3)
            ->has('conversations', 1)
            ->where('conversations.0.uuid', $convBudi->uuid)
            ->where('conversations.0.handled_by_name', 'Budi CS')
            ->where('conversations.0.ended_by.name', 'Budi CS')
        );

    // Filter Chat Selesai by Bot AI only
    $this->actingAs($superAdmin)
        ->withSession(['current_app_id' => 'filter-cs-app'])
        ->get('/conversations?status=ended&agent=bot')
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('admin/conversations/index')
            ->where('filters.agent', 'bot')
            ->has('conversations', 1)
            ->where('conversations.0.uuid', $convBot->uuid)
            ->where('conversations.0.handled_by_name', null)
        );
});
