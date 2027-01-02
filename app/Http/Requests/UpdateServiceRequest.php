<?php

namespace App\Http\Requests;

use App\Models\Category;
use App\Models\PortfolioSubCategory;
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
        $slug = Str::slug($this->textInput('slug') ?: $this->textInput('name'));
        $sub = is_numeric($this->input('sub_category_id')) ? PortfolioSubCategory::query()->find((int) $this->input('sub_category_id')) : null;

        // (a sub category's services share one address space: "logo-basic", "video-editing-basic")
        if ($sub !== null && $slug !== '' && ! str_starts_with($slug, $sub->slug.'-')) {
            $slug = Str::slug($sub->slug.'-'.$slug);
        }

        $this->merge(['slug' => $slug]);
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
            'slug' => ['required', 'string', 'max:255', Rule::unique('services', 'slug')->where('category_id', $this->input('category_id'))->withoutTrashed()->ignore($service->id)],
            'description' => ['nullable', 'string', 'max:3000'],
            // a service belongs to a sub category of its category; asked for whenever the category has any
            'sub_category_id' => [
                Rule::requiredIf(fn () => ($slug = Category::query()->whereKey($this->input('category_id'))->value('slug')) !== null
                    && PortfolioSubCategory::query()->where('category_slug', $slug)->exists()),
                'nullable', 'integer',
                Rule::exists('portfolio_sub_categories', 'id')->where(fn ($query) => $query->where('category_slug', Category::query()->whereKey($this->input('category_id'))->value('slug'))),
            ],
            'is_custom' => ['boolean'],
            // a Custom service has the same details but no price
            // a plain amount in Bangladeshi taka (BDT) ("120" or "120.50"): the checkout charges exactly this, so no ranges or text
            'price' => ['nullable', 'string', 'max:50', 'regex:/^\d{1,7}(\.\d{1,2})?$/'],
            'delivery' => ['nullable', 'string', 'max:50'],
            'features' => ['nullable', 'array', 'max:30'],
            'features.*' => ['nullable', 'string', 'max:200'],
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

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return ['price.regex' => 'Enter the price as a plain number in taka (BDT), like 120 or 120.50 (no ranges, symbols or text).'];
    }
}
