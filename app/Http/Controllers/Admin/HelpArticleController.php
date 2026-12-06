<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Application;
use App\Models\HelpArticle;
use App\Models\User;
use App\Support\HtmlSanitizer;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class HelpArticleController extends Controller
{
    /**
     * Display the help articles management page for the active application.
     */
    public function index(Request $request): Response
    {
        $user = $request->user();
        abort_if(! $user, 403);

        $application = Application::resolveActiveForUser($user, $request);

        $articles = $application->helpArticles()
            ->get()
            ->map(fn (HelpArticle $article): array => [
                'id' => $article->id,
                'application_id' => $article->application_id,
                'title' => $article->title,
                'content' => $article->content,
                'sort_order' => $article->sort_order,
                'is_published' => (bool) $article->is_published,
                'created_at' => $article->created_at?->translatedFormat('d M Y, H:i') ?? '-',
                'updated_at' => $article->updated_at?->translatedFormat('d M Y, H:i') ?? '-',
            ])
            ->values();

        return Inertia::render('admin/help/index', [
            'application' => [
                'id' => $application->id,
                'app_id' => $application->app_id,
                'name' => $application->name,
                'is_active' => (bool) $application->is_active,
                'chat_settings' => [
                    'bg_color' => data_get($application->chat_settings, 'bg_color', '#FFF9E6'),
                    'header_color' => data_get($application->chat_settings, 'header_color', '#FFD200'),
                    'header_text_color' => data_get($application->chat_settings, 'header_text_color', '#0a0a0a'),
                    'header_title' => data_get($application->chat_settings, 'header_title', $application->name),
                ],
            ],
            'articles' => $articles,
            'canManageHelp' => $user->isSuperAdmin(),
        ]);
    }

    /**
     * Store a newly created help article for the target application.
     */
    public function store(Request $request): RedirectResponse
    {
        $user = $request->user();
        abort_if(! $user?->isSuperAdmin(), 403, 'Hanya Admin yang berhak menambah artikel bantuan.');

        $validated = $request->validate([
            'application_id' => ['nullable', 'integer', 'exists:applications,id'],
            ...$this->articleRules(),
        ]);

        if (! empty($validated['application_id'])) {
            $application = Application::findOrFail((int) $validated['application_id']);
        } else {
            $application = Application::resolveActiveForUser($user, $request);
        }

        $this->ensureCanManageApplicationHelp($user, $application->id);

        $sanitizedContent = $this->sanitizeAndValidateContent($validated['content']);
        $nextOrder = ((int) $application->helpArticles()->max('sort_order')) + 1;

        $article = $application->helpArticles()->create([
            'title' => trim($validated['title']),
            'category' => null,
            'content' => $sanitizedContent,
            'sort_order' => $nextOrder,
            'is_published' => (bool) ($validated['is_published'] ?? true),
        ]);

        return back()->with('success', "Artikel bantuan '{$article->title}' berhasil ditambahkan.");
    }

    /**
     * Update the specified help article.
     */
    public function update(Request $request, HelpArticle $helpArticle): RedirectResponse
    {
        $user = $request->user();
        $this->ensureCanManageApplicationHelp($user, $helpArticle->application_id);

        $validated = $request->validate($this->articleRules());
        $sanitizedContent = $this->sanitizeAndValidateContent($validated['content']);

        $helpArticle->update([
            'title' => trim($validated['title']),
            'category' => null,
            'content' => $sanitizedContent,
            'is_published' => (bool) ($validated['is_published'] ?? $helpArticle->is_published),
        ]);

        return back()->with('success', "Artikel bantuan '{$helpArticle->title}' berhasil diperbarui.");
    }

    /**
     * Toggle publication visibility for a help article.
     */
    public function toggleStatus(Request $request, HelpArticle $helpArticle): RedirectResponse
    {
        $this->ensureCanManageApplicationHelp($request->user(), $helpArticle->application_id);

        $helpArticle->update([
            'is_published' => ! $helpArticle->is_published,
        ]);

        $statusLabel = $helpArticle->is_published ? 'ditayangkan' : 'disembunyikan (draft)';

        return back()->with('success', "Artikel '{$helpArticle->title}' berhasil {$statusLabel}.");
    }

    /**
     * Move a help article up or down within its application's display order.
     */
    public function move(Request $request, HelpArticle $helpArticle): RedirectResponse
    {
        $this->ensureCanManageApplicationHelp($request->user(), $helpArticle->application_id);

        $validated = $request->validate([
            'direction' => ['required', 'string', 'in:up,down'],
        ]);

        DB::transaction(function () use ($helpArticle, $validated): void {
            $articles = HelpArticle::query()
                ->where('application_id', $helpArticle->application_id)
                ->orderBy('sort_order')
                ->orderBy('id')
                ->get()
                ->values();

            $currentIndex = $articles->search(fn (HelpArticle $item): bool => $item->id === $helpArticle->id);
            if ($currentIndex === false) {
                return;
            }

            $targetIndex = $validated['direction'] === 'up' ? $currentIndex - 1 : $currentIndex + 1;
            if ($targetIndex < 0 || $targetIndex >= $articles->count()) {
                return;
            }

            $reordered = $articles->all();
            [$reordered[$currentIndex], $reordered[$targetIndex]] = [$reordered[$targetIndex], $reordered[$currentIndex]];

            foreach ($reordered as $position => $item) {
                if ((int) $item->sort_order !== $position + 1) {
                    $item->update(['sort_order' => $position + 1]);
                }
            }
        });

        return back()->with('success', 'Urutan artikel bantuan berhasil diperbarui.');
    }

    /**
     * Remove the specified help article from storage.
     */
    public function destroy(Request $request, HelpArticle $helpArticle): RedirectResponse
    {
        $this->ensureCanManageApplicationHelp($request->user(), $helpArticle->application_id);

        $title = $helpArticle->title;
        $helpArticle->delete();

        return back()->with('success', "Artikel bantuan '{$title}' berhasil dihapus.");
    }

    /**
     * Authorize admin access for the target application's help articles.
     */
    protected function ensureCanManageApplicationHelp(?User $user, int $applicationId): void
    {
        abort_if(
            ! $user?->isSuperAdmin() || ! $user->canAccessApplication($applicationId),
            403,
            'Anda tidak memiliki hak akses untuk mengelola artikel bantuan aplikasi ini.'
        );
    }

    /**
     * Validation rules shared by help article creation and updates.
     *
     * @return array<string, array<int, string>>
     */
    protected function articleRules(): array
    {
        return [
            'title' => ['required', 'string', 'max:160'],
            'content' => ['required', 'string', 'max:50000'],
            'is_published' => ['nullable', 'boolean'],
        ];
    }

    /**
     * Sanitize rich text HTML and ensure the article still contains readable text.
     */
    protected function sanitizeAndValidateContent(string $rawContent): string
    {
        $sanitized = HtmlSanitizer::sanitizeArticle($rawContent);

        if (HtmlSanitizer::toPlainText($sanitized) === '') {
            throw ValidationException::withMessages([
                'content' => 'Isi artikel bantuan tidak boleh kosong.',
            ]);
        }

        return $sanitized;
    }
}
