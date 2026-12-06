<?php

namespace App\Models;

use App\Events\MessageSent;
use Carbon\CarbonInterface;
use Database\Factories\ConversationFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property string $uuid
 * @property int $application_id
 * @property string|null $ip_address
 * @property string|null $city
 * @property string|null $user_agent
 * @property string|null $user_identifier
 * @property Carbon $last_activity_at
 * @property bool $is_taken_over
 * @property bool $is_waiting_admin
 * @property bool $is_archived
 * @property string|null $ended_reason
 * @property int|null $ended_by
 * @property Carbon|null $ended_at
 * @property Carbon|null $taken_over_at
 * @property int|null $taken_over_by
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property-read Application $application
 * @property-read User|null $takenOverBy
 * @property-read User|null $endedBy
 * @property-read Message|null $latestAdminMessage
 * @property-read Collection<int, Message> $messages
 */
#[Fillable([
    'uuid',
    'application_id',
    'user_identifier',
    'ip_address',
    'city',
    'user_agent',
    'last_activity_at',
    'is_taken_over',
    'is_waiting_admin',
    'is_archived',
    'ended_reason',
    'ended_by',
    'ended_at',
    'taken_over_at',
    'taken_over_by',
])]
class Conversation extends Model
{
    /** @use HasFactory<ConversationFactory> */
    use HasFactory;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'last_activity_at' => 'datetime',
            'is_taken_over' => 'boolean',
            'is_waiting_admin' => 'boolean',
            'is_archived' => 'boolean',
            'ended_at' => 'datetime',
            'taken_over_at' => 'datetime',
        ];
    }

    /**
     * Get the route key for the model.
     */
    public function getRouteKeyName(): string
    {
        return 'uuid';
    }

    /**
     * Get the application that owns the conversation.
     *
     * @return BelongsTo<Application, $this>
     */
    public function application(): BelongsTo
    {
        return $this->belongsTo(Application::class);
    }

    /**
     * Get the admin user who took over the conversation.
     *
     * @return BelongsTo<User, $this>
     */
    public function takenOverBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'taken_over_by');
    }

    /**
     * Get the admin user who completed the conversation.
     *
     * @return BelongsTo<User, $this>
     */
    public function endedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'ended_by');
    }

    /**
     * Get the messages for the conversation.
     *
     * @return HasMany<Message, $this>
     */
    public function messages(): HasMany
    {
        return $this->hasMany(Message::class);
    }

    /**
     * Get the latest message for the conversation.
     *
     * @return HasOne<Message, $this>
     */
    public function latestMessage(): HasOne
    {
        return $this->hasOne(Message::class)->latestOfMany();
    }

    /**
     * Get the latest human CS/admin message for the conversation.
     *
     * @return HasOne<Message, $this>
     */
    public function latestAdminMessage(): HasOne
    {
        return $this->hasOne(Message::class)->where('role', 'admin')->latestOfMany();
    }

    /**
     * Resolve the human CS/admin name associated with completing or handling this conversation.
     */
    public function resolveHandledByName(): ?string
    {
        $endedByName = $this->relationLoaded('endedBy')
            ? $this->endedBy?->name
            : $this->endedBy()->value('name');

        if ($endedByName) {
            return $endedByName;
        }

        $takenOverName = $this->relationLoaded('takenOverBy')
            ? $this->takenOverBy?->name
            : $this->takenOverBy()->value('name');

        if ($takenOverName) {
            return $takenOverName;
        }

        $adminMessage = $this->relationLoaded('latestAdminMessage')
            ? $this->latestAdminMessage
            : $this->latestAdminMessage()->with('sender:id,name')->first();

        if (! $adminMessage) {
            return null;
        }

        $senderName = $adminMessage->relationLoaded('sender')
            ? $adminMessage->sender?->name
            : $adminMessage->sender()->value('name');

        return $senderName ?? $adminMessage->sender_name;
    }

    /**
     * Mark conversation as ended by visitor ('user'), inactivity ('timeout'), or admin ('admin').
     */
    public function markAsEnded(string $reason, ?CarbonInterface $endedAt = null, ?int $timeoutMinutes = null, ?User $endedBy = null): bool
    {
        if ($this->ended_reason !== null) {
            return false;
        }

        $resolvedReason = in_array($reason, ['user', 'timeout', 'admin'], true) ? $reason : 'timeout';
        $resolvedEndedAt = $endedAt ?? now();
        $minutes = $timeoutMinutes ?? (int) config('ai.session_timeout', 10);

        $this->update([
            'ended_reason' => $resolvedReason,
            'ended_by' => $endedBy?->id ?? $this->taken_over_by,
            'ended_at' => $resolvedEndedAt,
            'is_waiting_admin' => false,
        ]);

        BotEscalation::where('conversation_id', $this->id)->update([
            'is_read' => true,
            'is_resolved' => true,
        ]);

        $content = match ($resolvedReason) {
            'user' => 'Pengguna telah mengakhiri sesi percakapan.',
            'admin' => 'Percakapan telah ditandai selesai oleh Admin CS.',
            default => "Sesi percakapan berakhir otomatis karena batas waktu ({$minutes} menit tanpa aktivitas).",
        };

        $systemMessage = Message::create([
            'conversation_id' => $this->id,
            'user_id' => $endedBy?->id,
            'sender_name' => $endedBy?->name,
            'role' => 'system',
            'content' => $content,
            'tokens_used' => 0,
        ]);

        $this->refresh();
        $systemMessage->setRelation('conversation', $this->loadMissing(['application']));
        MessageSent::safeDispatch($systemMessage);

        return true;
    }

    /**
     * Check inactivity deadline and mark as ended by timeout if expired.
     */
    public function syncTimeoutStatus(?int $timeoutMinutes = null): bool
    {
        if ($this->ended_reason !== null || ! $this->last_activity_at) {
            return false;
        }

        $minutes = $timeoutMinutes ?? (int) config('ai.session_timeout', 10);
        $expiredAt = $this->last_activity_at->copy()->addMinutes($minutes);

        if ($expiredAt->isPast()) {
            return $this->markAsEnded('timeout', $expiredAt, $minutes);
        }

        return false;
    }

    /**
     * Sync any open conversations that have exceeded inactivity timeout.
     */
    public static function syncExpiredConversations(?int $applicationId = null, ?int $timeoutMinutes = null): void
    {
        $minutes = $timeoutMinutes ?? (int) config('ai.session_timeout', 10);
        $cutoff = now()->subMinutes($minutes);

        static::query()
            ->whereNull('ended_reason')
            ->where('last_activity_at', '<=', $cutoff)
            ->when($applicationId, fn ($q) => $q->where('application_id', $applicationId))
            ->limit(50)
            ->get()
            ->each(fn (self $conv) => $conv->syncTimeoutStatus($minutes));
    }

    /**
     * Count unread escalations and unanswered visitor conversations for admin badges/favicon.
     *
     * @return array{unread_escalations: int, unread_chats: int, total_notifications: int}
     */
    public static function countUnreadAttentionForUser(?User $user, ?int $activeApplicationId = null): array
    {
        if (! $user) {
            return [
                'unread_escalations' => 0,
                'unread_chats' => 0,
                'total_notifications' => 0,
            ];
        }

        $hasAllAppAccess = $user->hasAllApplicationAccess();
        $assignedIds = $user->assigned_application_ids ?? [];

        if ($activeApplicationId !== null && ! $hasAllAppAccess && ! $user->canAccessApplication($activeApplicationId)) {
            return [
                'unread_escalations' => 0,
                'unread_chats' => 0,
                'total_notifications' => 0,
            ];
        }

        $unreadEscalationsQuery = BotEscalation::query()
            ->where('is_read', false)
            ->when(
                $activeApplicationId !== null,
                fn ($q) => $q->where('application_id', $activeApplicationId),
                fn ($q) => $q->when(! $hasAllAppAccess, fn ($sq) => $sq->whereIn('application_id', $assignedIds))
            );

        $unreadEscalationsCount = (clone $unreadEscalationsQuery)->count();
        $escalationConvIds = (clone $unreadEscalationsQuery)
            ->whereNotNull('conversation_id')
            ->pluck('conversation_id')
            ->all();

        $unreadChatConvIds = static::query()
            ->whereNull('ended_reason')
            ->when(
                $activeApplicationId !== null,
                fn ($q) => $q->where('application_id', $activeApplicationId),
                fn ($q) => $q->when(! $hasAllAppAccess, fn ($sq) => $sq->whereIn('application_id', $assignedIds))
            )
            ->whereHas('latestMessage', fn ($q) => $q->where('role', 'user'))
            ->pluck('id')
            ->all();

        $totalUnique = count(array_unique(array_merge($escalationConvIds, $unreadChatConvIds)));

        return [
            'unread_escalations' => $unreadEscalationsCount,
            'unread_chats' => count($unreadChatConvIds),
            'total_notifications' => max($totalUnique, $unreadEscalationsCount),
        ];
    }
}
