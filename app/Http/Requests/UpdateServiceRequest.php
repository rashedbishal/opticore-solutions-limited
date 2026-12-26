<?php

namespace App\Http\Requests;

use App\Models\Service;
use App\Models\ServiceField;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class UpdateServiceRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $this->merge([
            'slug' => Str::slug($this->textInput('slug') ?: $this->textInput('name')),
        ]);
    }

    /**
     * A text field as a string; anything else (a list sent by mistake) counts as empty so validation can refuse it.
     */
    private function textInput(string $key): string
    {
        $value = $this->input($key);

        return is_string($value) ? $value : '';
    }

    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        /** @var Service $service */
        $service = $this->route('service');

        return [
            'category_id' => ['required', 'integer', Rule::exists('categories', 'id')],
            'name' => ['required', 'string', 'max:255'],
            'slug' => ['required', 'string', 'max:255', Rule::unique('services', 'slug')->where('category_id', $this->input('category_id'))->ignore($service->id)],
            'description' => ['nullable', 'string', 'max:3000'],
            'sort_order' => ['nullable', 'integer', 'min:0', 'max:65535'],
            'is_active' => ['boolean'],

            // The draft order form: the whole list is replaced on save. It is
            // only checked as a form when it is published.
            'fields' => ['present', 'array', 'max:60'],
            'fields.*.key' => ['required', 'string', 'max:64', 'regex:/^[a-z][a-z0-9_]*$/', 'distinct'],
            'fields.*.label' => ['required', 'string', 'max:255'],
            'fields.*.type' => ['required', Rule::in(ServiceField::TYPES)],
            'fields.*.required' => ['boolean'],
            'fields.*.help_text' => ['nullable', 'string', 'max:1000'],
            'fields.*.options' => ['nullable', 'array', 'max:50'],
            'fields.*.options.*.value' => ['required', 'string', 'max:100'],
            'fields.*.options.*.label' => ['required', 'string', 'max:255'],
            'fields.*.options.*.preview_url' => ['nullable', 'url', 'max:1000'],
            'fields.*.config' => ['nullable', 'array'],
            'fields.*.config.min' => ['nullable', 'numeric'],
            'fields.*.config.max' => ['nullable', 'numeric'],
            'fields.*.config.max_length' => ['nullable', 'integer', 'min:1', 'max:5000'],
            'fields.*.config.multiple' => ['nullable', 'boolean'],
            'fields.*.show_if_field' => ['nullable', 'string', 'max:64'],
            'fields.*.show_if_equals' => ['nullable', 'string', 'max:255'],
        ];
    }
}
