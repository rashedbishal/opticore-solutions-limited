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
            'is_active' => ['boolean'],

            'process' => ['nullable', 'array'],
            'process.*.title' => ['required', 'string', 'max:100'],
            'process.*.description' => ['required', 'string', 'max:500'],
        ];
    }
}
