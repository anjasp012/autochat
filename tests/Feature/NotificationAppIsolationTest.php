<?php

use App\Events\BotEscalationCreated;
use App\Models\Application;
use App\Models\BotEscalation;
use App\Models\Conversation;
use App\Models\Message;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->superAdmin = User::factory()->create([
        'role' => 'super_admin',
        'is_admin' => true,
    ]);

    $this->multiAppAdmin = User::factory()->create([
        'role' => 'admin',
        'is_admin' => true,
    ]);
});

test('super_admin switching to second application does not inherit new chat or escalation badges from first application', function () {
    $app1 = Application::factory()->create(['app_id' => 'app-satu', 'name' => 'App Satu']);
    $app2 = Application::factory()->create(['app_id' => 'app-dua', 'name' => 'App Dua']);

    $convApp1 = Conversation::factory()->create([
        'application_id' => $app1->id,
        'user_identifier' => 'visitor-app-1',
        'is_waiting_admin' => true,
        'ended_reason' => null,
    ]);

    Message::create([
        'conversation_id' => $convApp1->id,
        'role' => 'user',
        'content' => 'Halo CS di App 1',
        'tokens_used' => 0,
    ]);

    BotEscalation::create([
        'application_id' => $app1->id,
        'conversation_id' => $convApp1->id,
        'user_identifier' => 'visitor-app-1',
        'type' => 'deposit_status',
        'title' => 'Konfirmasi Deposit App 1',
        'message' => 'Visitor menunggu CS di App 1',
        'is_read' => false,
        'is_resolved' => false,
    ]);

    // When App 1 is selected, super_admin sees App 1 badge & escalation
    $this->actingAs($this->superAdmin)
        ->withSession(['current_app_id' => $app1->app_id])
        ->get('/dashboard')
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->where('currentAppId', 'app-satu')
            ->where('chatNotifications.unread_chats', 1)
            ->where('chatNotifications.unread_escalations', 1)
            ->where('chatNotifications.total_notifications', 1)
            ->where('escalations.unread_count', 1)
            ->has('escalations.recent', 1)
            ->where('stats.unread_escalations', 1)
            ->where('stats.total_messages', 1)
        );

    $this->actingAs($this->superAdmin)
        ->withSession(['current_app_id' => $app1->app_id])
        ->getJson('/admin/notifications')
        ->assertOk()
        ->assertJsonPath('unread_count', 1)
        ->assertJsonPath('chat_notifications.total_notifications', 1)
        ->assertJsonCount(1, 'notifications');

    // When switched to App 2, badges, recent escalations, and notifications endpoint MUST be 0 / empty
    $this->actingAs($this->superAdmin)
        ->withSession(['current_app_id' => $app2->app_id])
        ->get('/dashboard')
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->where('currentAppId', 'app-dua')
            ->where('chatNotifications.unread_chats', 0)
            ->where('chatNotifications.unread_escalations', 0)
            ->where('chatNotifications.total_notifications', 0)
            ->where('escalations.unread_count', 0)
            ->has('escalations.recent', 0)
            ->where('stats.unread_escalations', 0)
            ->where('stats.total_messages', 0)
        );

    $this->actingAs($this->superAdmin)
        ->withSession(['current_app_id' => $app2->app_id])
        ->getJson('/admin/notifications')
        ->assertOk()
        ->assertJsonPath('unread_count', 0)
        ->assertJsonPath('chat_notifications.total_notifications', 0)
        ->assertJsonCount(0, 'notifications');
});

test('multi-app admin and mark-all-read stay strictly scoped to active application', function () {
    $app1 = Application::factory()->create(['app_id' => 'multi-1', 'name' => 'Multi 1']);
    $app2 = Application::factory()->create(['app_id' => 'multi-2', 'name' => 'Multi 2']);

    $this->multiAppAdmin->update([
        'assigned_application_ids' => [$app1->id, $app2->id],
    ]);

    $conv1 = Conversation::factory()->create([
        'application_id' => $app1->id,
        'is_waiting_admin' => true,
        'ended_reason' => null,
    ]);
    Message::create([
        'conversation_id' => $conv1->id,
        'role' => 'user',
        'content' => 'Pesan belum dibaca di app 1',
        'tokens_used' => 0,
    ]);
    $esc1 = BotEscalation::create([
        'application_id' => $app1->id,
        'conversation_id' => $conv1->id,
        'user_identifier' => 'user-1',
        'type' => 'escalation',
        'title' => 'Alert App 1',
        'message' => 'Alert App 1',
        'is_read' => false,
    ]);

    $conv2 = Conversation::factory()->create([
        'application_id' => $app2->id,
        'is_waiting_admin' => true,
        'ended_reason' => null,
    ]);
    $esc2 = BotEscalation::create([
        'application_id' => $app2->id,
        'conversation_id' => $conv2->id,
        'user_identifier' => 'user-2',
        'type' => 'escalation',
        'title' => 'Alert App 2',
        'message' => 'Alert App 2',
        'is_read' => false,
    ]);

    // Marking all read while viewing App 2 must only clear App 2's alert and keep App 1 unread
    $this->actingAs($this->multiAppAdmin)
        ->withSession(['current_app_id' => $app2->app_id])
        ->postJson('/admin/notifications/mark-all-read')
        ->assertOk()
        ->assertJsonPath('unread_count', 0)
        ->assertJsonPath('chat_notifications.total_notifications', 0);

    expect($esc2->fresh()->is_read)->toBeTrue();
    expect($esc1->fresh()->is_read)->toBeFalse();

    // Switching back to App 1 still shows App 1's unread count accurately
    $this->actingAs($this->multiAppAdmin)
        ->withSession(['current_app_id' => $app1->app_id])
        ->get('/dashboard')
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->where('currentAppId', 'multi-1')
            ->where('chatNotifications.total_notifications', 1)
            ->where('escalations.unread_count', 1)
        );
});

test('BotEscalationCreated broadcast payload counts unread alerts only within its own application', function () {
    $app1 = Application::factory()->create(['app_id' => 'bc-app-1', 'name' => 'BC 1']);
    $app2 = Application::factory()->create(['app_id' => 'bc-app-2', 'name' => 'BC 2']);

    $conv1 = Conversation::factory()->create(['application_id' => $app1->id]);
    $conv2 = Conversation::factory()->create(['application_id' => $app2->id]);

    BotEscalation::create([
        'application_id' => $app1->id,
        'conversation_id' => $conv1->id,
        'type' => 'escalation',
        'title' => 'App 1 Unread',
        'message' => 'App 1',
        'is_read' => false,
    ]);

    $esc2 = BotEscalation::create([
        'application_id' => $app2->id,
        'conversation_id' => $conv2->id,
        'type' => 'escalation',
        'title' => 'App 2 Unread',
        'message' => 'App 2',
        'is_read' => false,
    ]);

    $payload = (new BotEscalationCreated($esc2))->broadcastWith();

    expect($payload['application_app_id'])->toBe('bc-app-2');
    expect($payload['unread_count'])->toBe(1);
});
