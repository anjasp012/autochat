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

test('public chat send and session endpoints return WIB timestamps and real CS sender names', function () {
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
        ->postJson("/conversations/{$conversation->uuid}/reply", [
            'message' => 'Halo, saya Rina siap membantu.',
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
    }

    $adminMsg = $messages->firstWhere('role', 'admin');
    expect($adminMsg)->not->toBeNull();
    expect($adminMsg['sender_name'])->toBe('Rina Kartika');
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
        'role' => 'admin',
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
        'content' => 'Percakapan telah diambil alih oleh Budi Santoso.',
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
        'content' => 'Percakapan telah dialihkan kembali ke asisten otomatis oleh Budi Santoso.',
    ]);

    // Auditor fetches conversation messages JSON & Inertia detail page
    $this->actingAs($superAdmin)
        ->getJson("/conversations/{$conversation->uuid}/messages")
        ->assertOk()
        ->assertJsonPath('messages.1.sender_name', 'Budi Santoso');

    $this->actingAs($superAdmin)
        ->get("/conversations/{$conversation->uuid}")
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('admin/conversations/index')
            ->where('activeConversation.messages.1.sender_name', 'Budi Santoso')
        );
});
