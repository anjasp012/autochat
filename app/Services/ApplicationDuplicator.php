<?php

namespace App\Services;

use App\Models\Application;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class ApplicationDuplicator
{
    /**
     * Duplicate an application, its chat settings (including cloned media files), and knowledge base.
     */
    public function duplicate(Application $source, ?string $customName = null, ?string $customAppId = null): Application
    {
        $newAppId = $this->resolveUniqueAppId($source->app_id, $customAppId);
        $newName = $this->resolveTargetName($source->name, $customName);

        return DB::transaction(function () use ($source, $newAppId, $newName): Application {
            $clonedSettings = $this->cloneChatSettings(
                is_array($source->chat_settings) ? $source->chat_settings : [],
                $newAppId
            );

            $duplicated = Application::create([
                'app_id' => $newAppId,
                'name' => $newName,
                'description' => $source->description,
                'welcome_message' => $source->welcome_message,
                'chat_settings' => $clonedSettings,
                'theme' => $source->theme,
                'system_prompt' => $source->system_prompt,
                'model' => $source->model,
                'temperature' => $source->temperature,
                'max_tokens' => $source->max_tokens,
                'is_active' => $source->is_active,
            ]);

            $this->cloneKnowledgeBase($source, $duplicated);
            $this->cloneHelpArticles($source, $duplicated);

            return $duplicated;
        });
    }

    /**
     * Resolve a unique app_id slug for the duplicated application.
     */
    protected function resolveUniqueAppId(string $sourceAppId, ?string $customAppId = null): string
    {
        if ($customAppId !== null && trim($customAppId) !== '') {
            $base = Str::slug(trim($customAppId));
        } else {
            $base = Str::slug("{$sourceAppId}-copy");
        }

        if ($base === '') {
            $base = 'app-copy';
        }

        $base = Str::limit($base, 44, '');
        $candidate = $base;
        $counter = 2;

        while (Application::where('app_id', $candidate)->exists()) {
            $suffix = "-{$counter}";
            $candidate = Str::limit($base, 50 - strlen($suffix), '').$suffix;
            $counter++;
        }

        return $candidate;
    }

    /**
     * Resolve display name for the duplicated application.
     */
    protected function resolveTargetName(string $sourceName, ?string $customName = null): string
    {
        if ($customName !== null && trim($customName) !== '') {
            return Str::limit(trim($customName), 100, '');
        }

        $baseName = trim($sourceName);
        $candidate = Str::limit("{$baseName} (Copy)", 100, '');
        $counter = 2;

        while (Application::where('name', $candidate)->exists()) {
            $suffix = " (Copy {$counter})";
            $candidate = Str::limit($baseName, 100 - strlen($suffix), '').$suffix;
            $counter++;
        }

        return $candidate;
    }

    /**
     * Deep-copy chat_settings and physically clone local/data-URI images to new unique URIs.
     *
     * @param  array<string, mixed>  $settings
     * @return array<string, mixed>
     */
    protected function cloneChatSettings(array $settings, string $newAppId): array
    {
        $cloned = json_decode(json_encode($settings) ?: '[]', true);
        if (! is_array($cloned)) {
            $cloned = [];
        }

        foreach (['custom_icon_url', 'favicon_url', 'banner_image_url'] as $imageKey) {
            if (! empty($cloned[$imageKey]) && is_string($cloned[$imageKey])) {
                $cloned[$imageKey] = $this->cloneImageUri($cloned[$imageKey], $newAppId, $imageKey);
            }
        }

        /** @var array<string, string> $avatarUrlMap */
        $avatarUrlMap = [];

        if (! empty($cloned['cs_profiles']) && is_array($cloned['cs_profiles'])) {
            $cloned['cs_profiles'] = array_values(array_map(function ($profile, int $index) use ($newAppId, &$avatarUrlMap) {
                if (! is_array($profile)) {
                    return $profile;
                }

                $rawUrl = isset($profile['url']) && is_string($profile['url']) ? trim($profile['url']) : '';
                if ($rawUrl !== '' && ! str_starts_with($rawUrl, '/images/avatars/')) {
                    $newUrl = $this->cloneImageUri($rawUrl, $newAppId, "cs-profile-{$index}");
                    $avatarUrlMap[$rawUrl] = $newUrl;
                    $profile['url'] = $newUrl;
                }

                return $profile;
            }, $cloned['cs_profiles'], array_keys($cloned['cs_profiles'])));
        }

        if (! empty($cloned['selected_avatars']) && is_array($cloned['selected_avatars'])) {
            $cloned['selected_avatars'] = array_values(array_map(function ($avatarUrl, int $index) use ($newAppId, $avatarUrlMap) {
                if (! is_string($avatarUrl) || trim($avatarUrl) === '') {
                    return $avatarUrl;
                }

                if (isset($avatarUrlMap[$avatarUrl])) {
                    return $avatarUrlMap[$avatarUrl];
                }

                // Keep shared built-in preset avatars as-is; copy custom uploaded avatars
                if (str_starts_with($avatarUrl, '/images/avatars/')) {
                    return $avatarUrl;
                }

                return $this->cloneImageUri($avatarUrl, $newAppId, "avatar-{$index}");
            }, $cloned['selected_avatars'], array_keys($cloned['selected_avatars'])));
        }

        if (! empty($cloned['cs_avatar_url']) && is_string($cloned['cs_avatar_url'])) {
            $rawCsAvatar = $cloned['cs_avatar_url'];
            if (isset($avatarUrlMap[$rawCsAvatar])) {
                $cloned['cs_avatar_url'] = $avatarUrlMap[$rawCsAvatar];
            } elseif (! str_starts_with($rawCsAvatar, '/images/avatars/')) {
                $cloned['cs_avatar_url'] = $this->cloneImageUri($rawCsAvatar, $newAppId, 'cs-avatar-url');
            }
        }

        return $cloned;
    }

    /**
     * Copy an image (data URI, public storage file, or public/ asset) to a new unique file and return its new URI.
     */
    protected function cloneImageUri(string $uri, string $newAppId, string $slotKey): string
    {
        $trimmed = trim($uri);
        if ($trimmed === '') {
            return $trimmed;
        }

        // 1. Base64 Data URI -> decode and write as an independent file in public storage
        if (preg_match('/^data:image\/([a-z0-9.+-]+);base64,(.+)$/is', $trimmed, $matches)) {
            $mimeSubtype = strtolower($matches[1]);
            $bytes = base64_decode($matches[2], true);

            if ($bytes !== false) {
                $ext = $this->normalizeImageExtension($mimeSubtype);

                return $this->storeClonedBytes($bytes, $newAppId, $slotKey, $ext);
            }

            return $trimmed;
        }

        // Parse path component (handles both relative "/storage/..." and full app URLs)
        $path = parse_url($trimmed, PHP_URL_PATH);
        $path = is_string($path) ? $path : $trimmed;

        // 2. Public Storage URI (/storage/...)
        if (str_contains($path, '/storage/')) {
            $relativeStoragePath = ltrim(Str::after($path, '/storage/'), '/');
            if ($relativeStoragePath !== '' && ! str_contains($relativeStoragePath, '..') && Storage::disk('public')->exists($relativeStoragePath)) {
                $ext = pathinfo($relativeStoragePath, PATHINFO_EXTENSION) ?: 'png';
                $bytes = Storage::disk('public')->get($relativeStoragePath);

                if (is_string($bytes)) {
                    $newUri = $this->storeClonedBytes($bytes, $newAppId, $slotKey, $ext);

                    // Preserve absolute URL host only if the source used an absolute URL
                    if (preg_match('/^https?:\/\//i', $trimmed)) {
                        $parsed = parse_url($trimmed);
                        if (is_array($parsed) && isset($parsed['scheme'], $parsed['host'])) {
                            $port = isset($parsed['port']) ? ":{$parsed['port']}" : '';

                            return "{$parsed['scheme']}://{$parsed['host']}{$port}{$newUri}";
                        }
                    }

                    return $newUri;
                }
            }

            return $trimmed;
        }

        // 3. Local file in public/ directory (only when URI itself is relative or matches current app host)
        $isRelativePath = str_starts_with($trimmed, '/') && ! str_starts_with($trimmed, '//');
        if ($isRelativePath) {
            $relativePublicPath = ltrim($path, '/');
            $fullPublicPath = public_path($relativePublicPath);
            $realPublicBase = realpath(public_path());
            $realTargetFile = realpath($fullPublicPath);

            if (
                $relativePublicPath !== ''
                && ! str_contains($relativePublicPath, '..')
                && $realPublicBase !== false
                && $realTargetFile !== false
                && str_starts_with($realTargetFile, $realPublicBase)
                && is_file($realTargetFile)
            ) {
                $ext = pathinfo($realTargetFile, PATHINFO_EXTENSION) ?: 'png';
                $bytes = file_get_contents($realTargetFile);

                if ($bytes !== false) {
                    return $this->storeClonedBytes($bytes, $newAppId, $slotKey, $ext);
                }
            }
        }

        // External CDN URLs or non-resolvable strings stay copied as-is
        return $trimmed;
    }

    /**
     * Save copied image bytes under a brand-new unique path in public storage.
     */
    protected function storeClonedBytes(string $bytes, string $newAppId, string $slotKey, string $extension): string
    {
        $cleanSlot = Str::slug($slotKey) ?: 'media';
        $cleanExt = preg_replace('/[^a-z0-9]/i', '', strtolower($extension)) ?: 'png';
        $targetPath = sprintf(
            'app_media/%s/%s-%s.%s',
            $newAppId,
            $cleanSlot,
            Str::lower(Str::random(10)),
            $cleanExt
        );

        Storage::disk('public')->put($targetPath, $bytes);

        return '/storage/'.$targetPath;
    }

    /**
     * Map image MIME subtypes to standard file extensions.
     */
    protected function normalizeImageExtension(string $mimeSubtype): string
    {
        return match ($mimeSubtype) {
            'jpeg', 'pjpeg' => 'jpg',
            'svg+xml' => 'svg',
            'x-icon', 'vnd.microsoft.icon' => 'ico',
            default => $mimeSubtype,
        };
    }

    /**
     * Clone all knowledge base sources and chunks onto the duplicated application.
     */
    protected function cloneKnowledgeBase(Application $source, Application $duplicated): void
    {
        $sources = $source->knowledgeSources()->with('chunks')->get();

        foreach ($sources as $kbSource) {
            $clonedSource = $duplicated->knowledgeSources()->create([
                'url' => $kbSource->url,
                'title' => $kbSource->title,
                'crawl_status' => $kbSource->crawl_status,
                'last_crawled_at' => $kbSource->last_crawled_at,
                'error_message' => $kbSource->error_message,
                'total_chunks' => $kbSource->total_chunks,
            ]);

            foreach ($kbSource->chunks as $chunk) {
                $clonedSource->chunks()->create([
                    'application_id' => $duplicated->id,
                    'content' => $chunk->content,
                    'metadata' => $chunk->metadata,
                ]);
            }
        }
    }

    /**
     * Clone all help center articles onto the duplicated application.
     */
    protected function cloneHelpArticles(Application $source, Application $duplicated): void
    {
        $articles = $source->helpArticles()->get();

        foreach ($articles as $article) {
            $duplicated->helpArticles()->create([
                'title' => $article->title,
                'category' => null,
                'content' => $article->content,
                'sort_order' => $article->sort_order,
                'is_published' => $article->is_published,
            ]);
        }
    }
}
