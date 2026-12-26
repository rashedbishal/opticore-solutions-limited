<?php

namespace App\Http\Controllers;

use App\Models\Category;
use App\Models\CategoryPortfolioItem;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Cache;
use Inertia\Inertia;
use Inertia\Response;

class ServiceController extends Controller
{
    public function show(string $slug): Response
    {
        $serviceData = Cache::remember("categories.service-page.{$slug}", now()->addMinutes(60), function () use ($slug) {
            $category = Category::where('slug', $slug)
                ->where('is_active', true)
                ->with('portfolioItems')
                ->firstOrFail();

            return $this->present($category);
        });

        return Inertia::render('Services/Show', [
            'service' => $serviceData,
        ])->withViewData([
            'pageTitle' => $serviceData['metaTitle'] ?? $serviceData['name'],
            'pageDescription' => $serviceData['metaDescription'] ?? $serviceData['shortDescription'],
        ]);
    }

    /**
     * A service page's old address (/video-editing) moved to /old-web/video-editing.
     */
    public function legacy(string $slug): RedirectResponse
    {
        abort_unless(Category::where('slug', $slug)->where('is_active', true)->exists(), 404);

        return redirect()->route('services.show', ['slug' => $slug], 301);
    }

    /**
     * @return array<string, mixed>
     */
    private function present(Category $category): array
    {
        return [
            'name' => $category->label,
            'shortDescription' => $category->description,
            'metaTitle' => $category->meta_title,
            'metaDescription' => $category->meta_description,
            'ogTitle' => $category->og_title,
            'ogDescription' => $category->og_description,
            'longDescription' => $category->long_description,
            'href' => '/old-web/'.$category->slug,
            'icon' => $category->icon,
            'subServices' => $category->sub_services ?? [],
            'headings' => $category->headings,
            'reasons' => $category->reasons ?? [],
            'process' => $category->process ?? [],
            'portfolio' => $category->portfolioItems->map(fn (CategoryPortfolioItem $item) => [
                'title' => $item->title,
                'category' => $item->category,
                'description' => $item->description,
                'alt' => $item->alt,
                'image' => str_starts_with($item->image, '/') || str_starts_with($item->image, 'http')
                    ? $item->image
                    : asset('storage/'.$item->image),
            ])->toArray(),
        ];
    }
}
