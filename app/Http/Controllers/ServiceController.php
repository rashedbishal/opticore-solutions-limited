<?php

namespace App\Http\Controllers;

use App\Models\Category;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Collection;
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

            return $category->servicePagePayload();
        });

        $serviceData = $this->withPortfolioAsList($serviceData);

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
     * Whatever is in the cache, the page gets `portfolio` as a plain list. An entry written by older code may hold a
     * Collection, and a Collection that comes back unreadable becomes an object on the page: `.map` then fails there.
     *
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    private function withPortfolioAsList(array $data): array
    {
        $portfolio = $data['portfolio'] ?? [];

        $data['portfolio'] = match (true) {
            $portfolio instanceof Collection => $portfolio->values()->all(),
            is_array($portfolio) => array_values($portfolio),
            default => [],
        };

        return $data;
    }
}
