<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Models\SystemSetting;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class AiSettingController extends Controller
{
    /**
     * Show the Groq API key settings page (Super Admin only).
     */
    public function edit(Request $request): Response
    {
        abort_if(! $request->user()?->isSuperAdmin(), 403);

        $storedKey = SystemSetting::get('llm_api_key');
        $hasCustomKey = is_string($storedKey) && $storedKey !== '';
        $hasEnvKey = is_string(config('ai.api_key')) && config('ai.api_key') !== '';

        $maskedKey = null;
        if ($hasCustomKey) {
            $length = strlen($storedKey);
            $maskedKey = $length > 8
                ? substr($storedKey, 0, 4).str_repeat('•', max(4, $length - 8)).substr($storedKey, -4)
                : str_repeat('•', $length);
        }

        return Inertia::render('settings/ai', [
            'hasCustomKey' => $hasCustomKey,
            'hasEnvKey' => $hasEnvKey,
            'maskedKey' => $maskedKey,
        ]);
    }

    /**
     * Update or clear the Groq API key (Super Admin only).
     */
    public function update(Request $request): RedirectResponse
    {
        abort_if(! $request->user()?->isSuperAdmin(), 403);

        $validated = $request->validate([
            'api_key' => ['nullable', 'string', 'max:500'],
        ]);

        $apiKey = trim((string) ($validated['api_key'] ?? ''));

        if ($apiKey === '') {
            SystemSetting::where('key', 'llm_api_key')->delete();

            return back()->with('status', 'API Key Groq kustom dihapus. Sistem kembali menggunakan konfigurasi .env.');
        }

        SystemSetting::set('llm_api_key', $apiKey, 'encrypted', 'ai');

        return back()->with('status', 'API Key Groq berhasil disimpan.');
    }
}
