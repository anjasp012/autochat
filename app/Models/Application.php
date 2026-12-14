<?php

namespace App\Models;

use Database\Factories\ApplicationFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property string $app_id
 * @property string $name
 * @property string|null $description
 * @property string $theme
 * @property string $system_prompt
 * @property string $model
 * @property float $temperature
 * @property int $max_tokens
 * @property bool $is_active
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property-read Collection<int, Conversation> $conversations
 * @property-read Collection<int, HelpArticle> $helpArticles
 * @property-read Collection<int, KnowledgeSource> $knowledgeSources
 * @property-read Collection<int, KnowledgeChunk> $knowledgeChunks
 */
#[Fillable([
    'app_id',
    'name',
    'description',
    'welcome_message',
    'chat_settings',
    'theme',
    'system_prompt',
    'model',
    'temperature',
    'max_tokens',
    'is_active',
])]
class Application extends Model
{
    /** @use HasFactory<ApplicationFactory> */
    use HasFactory;

    /**
     * Supported visitor chat page layout themes.
     *
     * @var array<int, string>
     */
    public const THEMES = ['theme1', 'theme2'];

    /**
     * Get the normalized theme model name.
     */
    protected function getThemeAttribute(?string $value): string
    {
        if ($value === 'split' || $value === '' || $value === null) {
            return 'theme1';
        }

        if ($value === 'modern' || $value === 'centered') {
            return 'theme2';
        }

        return in_array($value, self::THEMES, true) ? $value : 'theme1';
    }

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'temperature' => 'float',
            'max_tokens' => 'integer',
            'is_active' => 'boolean',
            'chat_settings' => 'array',
        ];
    }

    /**
     * Get sanitized active AI model name.
     */
    protected function getModelAttribute(?string $value): string
    {
        if (empty($value) || str_contains($value, 'llama') || str_contains($value, 'GGUF') || str_contains($value, 'gpt-oss')) {
            return config('ai.model', 'qwen/qwen3.8-27b');
        }

        return $value;
    }

    /**
     * Scope query to only include active applications.
     */
    #[Scope]
    protected function active(Builder $query): Builder
    {
        return $query->where('is_active', true);
    }

    /**
     * Get conversations for this application.
     *
     * @return HasMany<Conversation, $this>
     */
    public function conversations(): HasMany
    {
        return $this->hasMany(Conversation::class);
    }

    /**
     * Get knowledge sources for this application.
     *
     * @return HasMany<KnowledgeSource, $this>
     */
    public function knowledgeSources(): HasMany
    {
        return $this->hasMany(KnowledgeSource::class);
    }

    /**
     * Get knowledge chunks for this application.
     *
     * @return HasMany<KnowledgeChunk, $this>
     */
    public function knowledgeChunks(): HasMany
    {
        return $this->hasMany(KnowledgeChunk::class);
    }

    /**
     * Get help articles for this application ordered for display.
     *
     * @return HasMany<HelpArticle, $this>
     */
    public function helpArticles(): HasMany
    {
        return $this->hasMany(HelpArticle::class)
            ->orderBy('sort_order')
            ->orderBy('id');
    }

    /**
     * Resolve the active application from session or the first accessible application without aborting.
     */
    public static function resolveForSessionOrFirst(?User $user, Request $request): ?self
    {
        if (! $user) {
            return null;
        }

        $sessionAppId = $request->session()->get('current_app_id');
        if ($sessionAppId) {
            $candidate = self::where('app_id', $sessionAppId)->first();
            if ($candidate && $user->canAccessApplication($candidate->id)) {
                return $candidate;
            }
        }

        $firstAccessible = self::query()
            ->when(! $user->hasAllApplicationAccess(), fn ($q) => $q->whereIn('id', $user->assigned_application_ids ?? []))
            ->first();

        if ($firstAccessible) {
            $request->session()->put('current_app_id', $firstAccessible->app_id);
        }

        return $firstAccessible;
    }

    /**
     * Resolve the currently active application for an authenticated CMS user.
     */
    public static function resolveActiveForUser(User $user, Request $request): self
    {
        $application = self::resolveForSessionOrFirst($user, $request);

        if (! $application) {
            if (! $user->hasAllApplicationAccess()) {
                abort(403, 'Belum ada aplikasi yang ditetapkan untuk akun Anda.');
            }

            abort(404, 'Belum ada aplikasi yang dibuat.');
        }

        return $application;
    }
}
