<?php

namespace App\Events;

use App\Models\Message;
use App\Support\WibDate;
use Illuminate\Broadcasting\Channel;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Log;

class MessageSent implements ShouldBroadcastNow
{
    use Dispatchable, InteractsWithSockets, SerializesModels;

    /**
     * Create a new event instance.
     */
    public function __construct(public Message $message)
    {
        $this->message->loadMissing(['conversation.application', 'conversation.takenOverBy', 'sender']);
    }

    /**
     * Safely dispatch the event without breaking the request if Reverb server is offline.
     */
    public static function safeDispatch(Message $message): void
    {
        try {
            static::dispatch($message);
        } catch (\Throwable $e) {
            Log::warning('Broadcasting MessageSent skipped: '.$e->getMessage());
        }
    }

    /**
     * The event's broadcast name.
     */
    public function broadcastAs(): string
    {
        return 'MessageSent';
    }

    /**
     * Get the channels the event should broadcast on.
     *
     * @return array<int, Channel>
     */
    public function broadcastOn(): array
    {
        $channels = [
            new Channel('conversation.'.$this->message->conversation->uuid),
            new Channel('conversations'),
        ];

        if ($this->message->conversation->application) {
            $channels[] = new Channel('conversations.'.$this->message->conversation->application->app_id);
        }

        return $channels;
    }

    /**
     * Get the data to broadcast.
     *
     * @return array<string, mixed>
     */
    public function broadcastWith(): array
    {
        $conversation = $this->message->conversation;
        $senderName = $this->message->sender?->name
            ?? $this->message->sender_name
            ?? ($this->message->role === 'admin' ? $conversation->takenOverBy?->name : null);

        return [
            'id' => $this->message->id,
            'role' => $this->message->role,
            'sender_name' => $senderName,
            'content' => $this->message->content,
            'media_url' => $this->message->media_url,
            'media_type' => $this->message->media_type,
            'created_at' => WibDate::formatDateTime($this->message->created_at ?? now()),
            'conversation_uuid' => $conversation->uuid,
            'application_app_id' => $conversation->application?->app_id,
            'is_taken_over' => (bool) $conversation->is_taken_over,
            'is_waiting_admin' => (bool) $conversation->is_waiting_admin,
            'taken_over_by' => $conversation->taken_over_by,
            'is_archived' => (bool) $conversation->is_archived,
            'ended_reason' => $conversation->ended_reason,
            'ended_at' => $conversation->ended_at?->toIso8601String(),
        ];
    }
}
