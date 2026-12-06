<?php

use App\Models\Application;
use App\Models\HelpArticle;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->superAdmin = User::factory()->create([
        'role' => 'super_admin',
        'is_admin' => true,
    ]);

    $this->admin = User::factory()->create([
        'role' => 'admin',
        'is_admin' => true,
    ]);

    $this->operator = User::factory()->create([
        'role' => 'operator',
        'is_admin' => false,
    ]);
});

test('unauthenticated users visiting help routes are redirected to login instead of public chat', function () {
    $this->get('/help')->assertRedirect('/login');
    $this->get('/bantuan')->assertRedirect('/login');
});

test('each application has isolated help articles in CMS and visitor chat', function () {
    $appA = Application::factory()->create([
        'app_id' => 'toko-a',
        'name' => 'Toko A',
    ]);
    $appB = Application::factory()->create([
        'app_id' => 'toko-b',
        'name' => 'Toko B',
    ]);

    $articleA1 = HelpArticle::factory()->create([
        'application_id' => $appA->id,
        'title' => 'Panduan Belanja Toko A',
        'content' => '<p>Langkah belanja di <strong>Toko A</strong>.</p>',
        'sort_order' => 1,
        'is_published' => true,
    ]);

    HelpArticle::factory()->create([
        'application_id' => $appA->id,
        'title' => 'Draft Internal Toko A',
        'content' => 'Belum siap tayang.',
        'sort_order' => 2,
        'is_published' => false,
    ]);

    $articleB1 = HelpArticle::factory()->create([
        'application_id' => $appB->id,
        'title' => 'Ketentuan Layanan Toko B',
        'content' => '<p>Aturan layanan khusus Toko B.</p>',
        'sort_order' => 1,
        'is_published' => true,
    ]);

    // Super admin sees App A articles when App A is selected
    $this->actingAs($this->superAdmin)
        ->withSession(['current_app_id' => $appA->app_id])
        ->get('/help')
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('admin/help/index')
            ->where('application.app_id', 'toko-a')
            ->where('canManageHelp', true)
            ->has('articles', 2)
            ->where('articles.0.title', 'Panduan Belanja Toko A')
        );

    // Switching to App B shows only App B articles
    $this->actingAs($this->superAdmin)
        ->withSession(['current_app_id' => $appB->app_id])
        ->get('/help')
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('admin/help/index')
            ->where('application.app_id', 'toko-b')
            ->has('articles', 1)
            ->where('articles.0.title', 'Ketentuan Layanan Toko B')
        );

    // Public visitor chat renders only published articles belonging to that specific app
    $this->get("/chat/{$appA->app_id}")
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('chat/show')
            ->has('helpArticles', 1)
            ->where('helpArticles.0.id', $articleA1->id)
            ->where('helpArticles.0.title', 'Panduan Belanja Toko A')
        );

    $this->get("/chat/{$appB->app_id}")
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('chat/show')
            ->has('helpArticles', 1)
            ->where('helpArticles.0.id', $articleB1->id)
            ->where('helpArticles.0.title', 'Ketentuan Layanan Toko B')
        );
});

test('scoped admin can create, update, toggle publish, reorder, and delete help articles for assigned apps only', function () {
    $assignedApp = Application::factory()->create(['app_id' => 'assigned-help-app', 'name' => 'Assigned App']);
    $otherApp = Application::factory()->create(['app_id' => 'other-help-app', 'name' => 'Other App']);

    $this->admin->update(['assigned_application_ids' => [$assignedApp->id]]);

    $otherArticle = HelpArticle::factory()->create([
        'application_id' => $otherApp->id,
        'title' => 'Artikel App Lain',
        'content' => 'Isi rahasia app lain.',
    ]);

    // Create 2 articles for assigned app (including rich text HTML)
    $this->actingAs($this->admin)
        ->post('/help', [
            'application_id' => $assignedApp->id,
            'title' => 'Artikel Pertama',
            'content' => '<h2>Langkah</h2><ol><li><strong>Login</strong> ke akun</li><li><a href="https://example.com" onclick="alert(1)">Buka bantuan</a></li></ol><script>alert(1)</script><a href="javascript:alert(1)">link berbahaya</a>',
            'is_published' => true,
        ])
        ->assertRedirect();

    $this->actingAs($this->admin)
        ->post('/help', [
            'application_id' => $assignedApp->id,
            'title' => 'Artikel Kedua',
            'content' => '<p>Isi panduan kedua.</p>',
            'is_published' => true,
        ])
        ->assertRedirect();

    $first = HelpArticle::where('title', 'Artikel Pertama')->firstOrFail();
    $second = HelpArticle::where('title', 'Artikel Kedua')->firstOrFail();
    expect($first->category)->toBeNull();
    expect($first->content)->toContain('<h2>Langkah</h2>');
    expect($first->content)->toContain('<strong>Login</strong>');
    expect($first->content)->toContain('href="https://example.com"');
    expect($first->content)->not->toContain('<script>');
    expect($first->content)->not->toContain('onclick');
    expect($first->content)->not->toContain('javascript:');
    expect($first->content)->toContain('link berbahaya');
    expect($first->sort_order)->toBeLessThan($second->sort_order);

    // Reject empty rich-text HTML payload containing only blank tags
    $this->actingAs($this->admin)
        ->post('/help', [
            'application_id' => $assignedApp->id,
            'title' => 'Artikel Kosong',
            'content' => '<p><br></p>',
        ])
        ->assertSessionHasErrors('content');

    // Move second article up
    $this->actingAs($this->admin)
        ->post("/help/{$second->id}/move", ['direction' => 'up'])
        ->assertRedirect();

    expect($second->fresh()->sort_order)->toBeLessThan($first->fresh()->sort_order);

    // Update first article
    $this->actingAs($this->admin)
        ->put("/help/{$first->id}", [
            'title' => 'Artikel Pertama Diperbarui',
            'content' => '<p>Isi panduan yang <em>diperbarui</em>.</p>',
            'is_published' => true,
        ])
        ->assertRedirect();

    expect($first->fresh()->title)->toBe('Artikel Pertama Diperbarui');
    expect($first->fresh()->category)->toBeNull();
    expect($first->fresh()->content)->toBe('<p>Isi panduan yang <em>diperbarui</em>.</p>');

    // Toggle status to draft and confirm hidden on public chat
    $this->actingAs($this->admin)
        ->patch("/help/{$first->id}/toggle-status")
        ->assertRedirect();

    expect($first->fresh()->is_published)->toBeFalse();

    $this->get("/chat/{$assignedApp->app_id}")
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->has('helpArticles', 1)
            ->where('helpArticles.0.id', $second->id)
        );

    // Delete article
    $this->actingAs($this->admin)
        ->delete("/help/{$first->id}")
        ->assertRedirect();

    expect(HelpArticle::find($first->id))->toBeNull();

    // Cross-application tampering by regular admin is forbidden
    $this->actingAs($this->admin)
        ->post('/help', [
            'application_id' => $otherApp->id,
            'title' => 'Disusupkan',
            'content' => 'Konten ilegal.',
        ])
        ->assertForbidden();

    $this->actingAs($this->admin)
        ->put("/help/{$otherArticle->id}", [
            'title' => 'Diubah Ilegal',
            'content' => 'Konten ilegal.',
        ])
        ->assertForbidden();

    $this->actingAs($this->admin)
        ->patch("/help/{$otherArticle->id}/toggle-status")
        ->assertForbidden();

    $this->actingAs($this->admin)
        ->post("/help/{$otherArticle->id}/move", ['direction' => 'up'])
        ->assertForbidden();

    $this->actingAs($this->admin)
        ->delete("/help/{$otherArticle->id}")
        ->assertForbidden();
});

test('operator can view assigned app help articles read-only but cannot mutate them', function () {
    $app = Application::factory()->create(['app_id' => 'op-help-app', 'name' => 'Op App']);
    $this->operator->update(['assigned_application_ids' => [$app->id]]);

    $article = HelpArticle::factory()->create([
        'application_id' => $app->id,
        'title' => 'Artikel Operasional',
        'content' => 'Panduan untuk tim dan user.',
    ]);

    $this->actingAs($this->operator)
        ->get('/help')
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('admin/help/index')
            ->where('canManageHelp', false)
            ->has('articles', 1)
        );

    $this->actingAs($this->operator)
        ->post('/help', [
            'application_id' => $app->id,
            'title' => 'Tidak Boleh',
            'content' => 'Tidak Boleh',
        ])
        ->assertForbidden();

    $this->actingAs($this->operator)
        ->put("/help/{$article->id}", [
            'title' => 'Tidak Boleh',
            'content' => 'Tidak Boleh',
        ])
        ->assertForbidden();

    $this->actingAs($this->operator)
        ->delete("/help/{$article->id}")
        ->assertForbidden();
});

test('duplicating an application also clones its help articles', function () {
    $source = Application::factory()->create([
        'app_id' => 'help-source',
        'name' => 'Help Source',
    ]);

    HelpArticle::factory()->create([
        'application_id' => $source->id,
        'title' => 'Artikel Sumber 1',
        'content' => '<p>Konten artikel sumber 1.</p>',
        'sort_order' => 1,
        'is_published' => true,
    ]);

    HelpArticle::factory()->create([
        'application_id' => $source->id,
        'title' => 'Artikel Sumber Draft',
        'content' => 'Konten draft.',
        'sort_order' => 2,
        'is_published' => false,
    ]);

    $this->actingAs($this->superAdmin)
        ->post("/admin/applications/{$source->id}/duplicate", [
            'name' => 'Help Clone',
            'app_id' => 'help-clone',
        ])
        ->assertRedirect('/setting');

    $cloned = Application::where('app_id', 'help-clone')->firstOrFail();
    $clonedArticles = $cloned->helpArticles()->get();

    expect($clonedArticles)->toHaveCount(2);
    expect($clonedArticles[0]->title)->toBe('Artikel Sumber 1');
    expect($clonedArticles[0]->is_published)->toBeTrue();
    expect($clonedArticles[1]->title)->toBe('Artikel Sumber Draft');
    expect($clonedArticles[1]->is_published)->toBeFalse();
});
