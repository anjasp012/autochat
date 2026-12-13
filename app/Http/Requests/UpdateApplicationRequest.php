<?php

namespace App\Http\Requests;

use App\Models\Application;
use App\Models\SystemSetting;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateApplicationRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        $user = $this->user();
        /** @var Application|null $application */
        $application = $this->route('application');

        if (! $user || ! $application || ! $user->canAccessApplication($application->id)) {
            return false;
        }

        if (! $user->isPrimarySuperAdmin()) {
            $currentTheme = $application->theme;
            $incomingTheme = $this->input('theme');
            $incomingLayoutModel = $this->input('chat_settings.layout_model');

            if (
                ($incomingTheme !== null && $incomingTheme !== $currentTheme)
                || ($incomingLayoutModel !== null && $incomingLayoutModel !== $currentTheme)
            ) {
                abort(403, 'Hanya Super Admin yang berhak mengganti theme tampilan aplikasi.');
            }
        }

        return true;
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        if (! $this->user()?->isSuperAdmin()) {
            return [
                'chat_settings' => ['required', 'array'],
                'chat_settings.canned_responses' => ['present', 'array'],
                'chat_settings.canned_responses.*.id' => ['nullable', 'string', 'max:100'],
                'chat_settings.canned_responses.*.shortcut' => ['required', 'string', 'max:100'],
                'chat_settings.canned_responses.*.content' => ['required', 'string', 'max:10000'],
                'chat_settings.canned_responses.*.scope' => ['nullable', 'in:shared,private'],
                'chat_settings.canned_responses.*.created_by' => ['nullable', 'string', 'max:100'],
                'chat_settings.canned_responses.*.updated_at' => ['nullable', 'string', 'max:100'],
            ];
        }

        /** @var Application $application */
        $application = $this->route('application');

        return [
            'app_id' => [
                'required',
                'string',
                'max:50',
                'alpha_dash:ascii',
                Rule::unique('applications', 'app_id')->ignore($application->id),
            ],
            'name' => ['required', 'string', 'max:100'],
            'description' => ['nullable', 'string', 'max:1000'],
            'welcome_message' => ['nullable', 'string', 'max:5000'],
            'chat_settings' => ['nullable', 'array'],
            'chat_settings.*' => ['nullable'],
            'theme' => ['nullable', 'string', Rule::in(Application::THEMES)],
            'chat_settings.layout_model' => ['nullable', 'string', Rule::in(Application::THEMES)],
            'system_prompt' => ['required', 'string', 'max:20000'],
            'model' => ['nullable', 'string', 'max:100'],
            'temperature' => ['nullable', 'numeric', 'between:0,2'],
            'max_tokens' => ['nullable', 'integer', 'between:64,8192'],
            'is_active' => ['boolean'],
        ];
    }

    /**
     * Prepare inputs for validation.
     */
    protected function prepareForValidation(): void
    {
        if (! $this->user()?->isSuperAdmin()) {
            $cannedResponses = $this->input('chat_settings.canned_responses');

            if (is_array($cannedResponses)) {
                $normalized = array_values(array_map(function (mixed $item): mixed {
                    if (! is_array($item)) {
                        return $item;
                    }

                    $shortcut = is_scalar($item['shortcut'] ?? null)
                        ? strtolower(ltrim(trim((string) $item['shortcut']), '# '))
                        : ($item['shortcut'] ?? null);

                    $scope = ($item['scope'] ?? null) === 'private' ? 'private' : 'shared';

                    return [
                        'id' => isset($item['id']) && is_scalar($item['id']) && trim((string) $item['id']) !== ''
                            ? trim((string) $item['id'])
                            : null,
                        'shortcut' => $shortcut,
                        'content' => is_scalar($item['content'] ?? null)
                            ? trim((string) $item['content'])
                            : ($item['content'] ?? null),
                        'scope' => $scope,
                        'created_by' => isset($item['created_by']) && is_scalar($item['created_by']) && trim((string) $item['created_by']) !== ''
                            ? mb_substr(trim((string) $item['created_by']), 0, 100)
                            : null,
                        'updated_at' => isset($item['updated_at']) && is_scalar($item['updated_at']) && trim((string) $item['updated_at']) !== ''
                            ? mb_substr(trim((string) $item['updated_at']), 0, 100)
                            : null,
                    ];
                }, $cannedResponses));

                $chatSettings = is_array($this->input('chat_settings')) ? $this->input('chat_settings') : [];
                $chatSettings['canned_responses'] = $normalized;

                $this->merge([
                    'chat_settings' => $chatSettings,
                ]);
            }

            return;
        }

        /** @var Application|null $application */
        $application = $this->route('application');

        $this->merge([
            'model' => $this->input('model') ?: ($application?->model ?? (SystemSetting::get('ai_model') ?: config('ai.model', 'openai/gpt-oss-120b'))),
            'temperature' => (float) ($this->input('temperature') ?? ($application?->temperature ?? 0.70)),
            'max_tokens' => (int) ($this->input('max_tokens') ?? ($application?->max_tokens ?? 2048)),
            'is_active' => $this->boolean('is_active', true),
        ]);
    }
}
