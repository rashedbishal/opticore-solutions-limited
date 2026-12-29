<?php

namespace App\Http\Requests;

use App\Http\Controllers\Admin\CategoryController;
use App\Models\Category;
use App\Support\IconCatalogue;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateCategoryRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        return [
            'label' => ['required', 'string', 'max:100'],
            'description' => ['nullable', 'string', 'max:500'],
            'meta_title' => ['nullable', 'string', 'max:160'],
            'meta_description' => ['nullable', 'string', 'max:320'],
            'og_title' => ['nullable', 'string', 'max:160'],
            'og_description' => ['nullable', 'string', 'max:320'],
            'sort_order' => ['nullable', 'integer', 'min:0', 'max:9999'],

            // Marketing/service-page fields — all optional so a category
            // can keep being a plain hire-us grouping with none of this set.
            'icon' => ['nullable', 'string', Rule::in(IconCatalogue::names())],
            'scene' => ['nullable', 'string', Rule::in(CategoryController::SCENES)],
            'tile_color' => ['nullable', 'string', Rule::in(CategoryController::TILE_COLORS)],
            'color' => ['nullable', 'string', Rule::in(CategoryController::ALLOWED_COLORS)],
            // Required only when publishing — otherwise a category can be
            // marked active with an empty hero paragraph on a live page.
            'long_description' => [
                Rule::requiredIf(fn () => $this->boolean('is_active')),
                'nullable', 'string', 'max:2000',
            ],
            'is_active' => ['boolean'],

            'headings' => ['nullable', 'array'],
            'headings.capabilities.eyebrow' => ['nullable', 'string', 'max:60'],
            'headings.capabilities.title' => ['nullable', 'string', 'max:120'],
            'headings.whyOpticore.eyebrow' => ['nullable', 'string', 'max:60'],
            'headings.whyOpticore.title' => ['nullable', 'string', 'max:120'],
            'headings.process.eyebrow' => ['nullable', 'string', 'max:60'],
            'headings.process.title' => ['nullable', 'string', 'max:120'],
            'headings.selectedWork.eyebrow' => ['nullable', 'string', 'max:60'],
            'headings.selectedWork.title' => ['nullable', 'string', 'max:120'],

            'sub_services' => ['nullable', 'array'],
            'sub_services.*.title' => ['required', 'string', 'max:100'],
            'sub_services.*.description' => ['required', 'string', 'max:500'],
            // the details page of each sub service; lists are one entry per line
            'sub_services.*.gallery' => ['nullable', 'string', 'max:150'],
            'sub_services.*.overview' => ['nullable', 'string', 'max:3000'],
            'sub_services.*.includes' => ['nullable', 'string', 'max:2000'],
            'sub_services.*.packages' => ['nullable', 'array'],
            ...$this->packageRules(),

            'reasons' => ['nullable', 'array'],
            'reasons.*.title' => ['required', 'string', 'max:100'],
            'reasons.*.description' => ['required', 'string', 'max:500'],

            'process' => ['nullable', 'array'],
            'process.*.title' => ['required', 'string', 'max:100'],
            'process.*.description' => ['required', 'string', 'max:500'],

            'floating_card_enabled' => ['boolean'],
            'floating_card_title' => ['nullable', 'string', 'max:100'],
            'floating_card_description' => ['nullable', 'string', 'max:600'],
            'floating_card_sort_order' => ['nullable', 'integer', 'min:0', 'max:9999'],
        ];
    }

    /** @return array<string, list<string>> */
    private function packageRules(): array
    {
        $rules = [];

        foreach (Category::PACKAGE_TIERS as $tier) {
            $key = "sub_services.*.packages.{$tier}";
            $rules[$key] = ['nullable', 'array'];

            foreach (['summary' => 200, 'price_individual' => 40, 'price_company' => 40, 'delivery' => 40, 'revisions' => 40, 'features' => 1000] as $field => $max) {
                $rules["{$key}.{$field}"] = ['nullable', 'string', "max:{$max}"];
            }
        }

        return $rules;
    }
}
