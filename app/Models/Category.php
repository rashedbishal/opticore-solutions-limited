<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use App\Support\IconCatalogue;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;

class Category extends Model
{
    use Auditable, HasFactory;

    protected $fillable = [
        'slug',
        'label',
        'description',
        'meta_title',
        'meta_description',
        'og_title',
        'og_description',
        'sort_order',
        'icon',
        'scene',
        'tile_color',
        'process',
        'is_active',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'sort_order' => 'integer',
            'process' => 'array',
            'is_active' => 'boolean',
        ];
    }

    /**
     * Cached category list keyed by slug, in the same shape as the former
     * config('portfolio.categories') array. `icon` is additive —
     * consumers that only destructure `label`/`description` are unaffected.
     *
     * @return array<string, array{label: string, description: string|null, meta_title: string|null, meta_description: string|null, og_title: string|null, og_description: string|null, icon: string|null, is_active: bool}>
     */
    public static function configShape(): array
    {
        return Cache::remember('categories.config-shape', now()->addMinutes(60), function () {
            return self::query()
                ->orderBy('sort_order')
                ->orderBy('id')
                ->get()
                ->mapWithKeys(fn (Category $category) => [
                    $category->slug => [
                        'label' => $category->label,
                        'description' => $category->description,
                        'meta_title' => $category->meta_title,
                        'meta_description' => $category->meta_description,
                        'og_title' => $category->og_title,
                        'og_description' => $category->og_description,
                        'icon' => $category->icon,
                        'is_active' => $category->is_active,
                    ],
                ])
                ->toArray();
        });
    }

    private static function publicMediaUrl(?string $path): ?string
    {
        if ($path === null || $path === '') {
            return null;
        }

        if (str_starts_with($path, '/') || str_starts_with($path, 'http://') || str_starts_with($path, 'https://')) {
            return $path;
        }

        return asset('storage/'.$path);
    }

    /**
     * The buttons on the new home page's arc: the active categories that have an icon, in the CMS order. Each carries
     * the icon's SVG markup (from the Lucide catalogue) for the page to draw.
     *
     * @return array<int, array{slug: string, label: string, icon: string, svg: string}>
     */
    public static function homeServiceButtons(): array
    {
        return self::query()
            ->where('is_active', true)
            ->whereNotNull('icon')
            ->where('icon', '!=', '')
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get(['slug', 'label', 'icon'])
            ->map(fn (self $category) => [
                'slug' => $category->slug,
                'label' => $category->label,
                'icon' => $category->icon,
                'svg' => IconCatalogue::svg($category->icon),
            ])
            ->filter(fn (array $button) => $button['svg'] !== null)
            ->values()
            ->all();
    }

    /**
     * The tiles of the "Start now" services page: every active category in the CMS order.
     *
     * @return list<array{slug: string, name: string, line: string, scene: string|null, color: string|null, icon: string|null, items: list<array{slug: string, name: string, line: string, image: string|null}>}>
     */
    public static function startServices(): array
    {
        return self::query()
            ->where('is_active', true)
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get()
            ->map(fn (self $category) => $category->startService())
            ->values()
            ->all();
    }

    /**
     * The "What clients say" section of a sub category page: its client reviews in the Review Control order, or none
     * while the switch (CMS: Website settings) is off. Only what is shown on the page leaves here, never the client's account.
     *
     * @return list<array{name: string, type: string, rating: int, comment: string, image: string|null}>
     */
    private static function reviewsFor(PortfolioSubCategory $sub): array
    {
        if (! SiteSetting::current()->show_reviews) {
            return [];
        }

        return ClientReview::query()
            ->where('sub_category_id', $sub->id)
            ->orderBy('sort_order')
            ->orderByDesc('created_at')
            ->limit(12)
            ->get()
            ->map(fn (ClientReview $review): array => [
                'name' => (string) $review->username,
                'type' => (string) $review->client_type,
                'rating' => max(1, min(5, (int) $review->rating)),
                'comment' => (string) $review->comment,
                'image' => $review->image_path ? asset('storage/'.$review->image_path) : null,
            ])
            ->values()
            ->all();
    }

    /**
     * The sub categories of this service (CMS: Sub Categories), in their order.
     *
     * @return Collection<int, PortfolioSubCategory>
     */
    private function startSubCategories(): Collection
    {
        return PortfolioSubCategory::query()
            ->where('category_slug', $this->slug)
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get();
    }

    /**
     * A sub category's services as the page's packages: its active services in their order (CMS: Services), each with its own
     * price, delivery time and features. A service marked Custom has the same but no price.
     *
     * @return list<array{slug: string, name: string, summary: string, price: string, delivery: string, features: list<string>, custom: bool}>
     */
    private static function startPackages(PortfolioSubCategory $sub): array
    {
        return $sub->services()
            ->where('is_active', true)
            ->get()
            ->map(fn (Service $service) => [
                'slug' => $service->slug,
                'name' => $service->name,
                'summary' => trim((string) $service->description),
                'price' => $service->is_custom ? '' : trim((string) $service->price),
                'delivery' => trim((string) $service->delivery),
                'features' => collect((array) $service->features)
                    ->map(fn ($line) => trim((string) $line))
                    ->filter()
                    ->values()
                    ->all(),
                'custom' => (bool) $service->is_custom,
            ])
            ->values()
            ->all();
    }

    /**
     * One sub category's details page, or null when there is no such page.
     *
     * @return array<string, mixed>|null
     */
    public static function startServiceDetail(string $categorySlug, string $serviceSlug): ?array
    {
        $categories = self::query()
            ->where('is_active', true)
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get();
        $position = $categories->search(fn (self $category) => $category->slug === $categorySlug);

        if ($position === false) {
            return null;
        }

        $category = $categories[$position];
        $sub = $category->startSubCategories()->firstWhere('slug', $serviceSlug);

        if ($sub === null) {
            return null;
        }

        return [
            'category' => $category->startService(),
            'position' => (int) $position,
            'gallery' => self::gallery($sub),
            'search' => $categories
                ->map(function (self $other) {
                    $tile = $other->startService();

                    return ['slug' => $tile['slug'], 'name' => $tile['name'], 'items' => $tile['items']];
                })
                ->filter(fn (array $group) => $group['items'] !== [])
                ->values()
                ->all(),
            'service' => [
                'slug' => $sub->slug,
                'name' => $sub->name,
                'line' => (string) $sub->description,
                'overview' => '',
                'includes' => collect((array) $sub->description_points)
                    ->map(fn ($point) => trim((string) data_get($point, 'label')))
                    ->filter()
                    ->values()
                    ->all(),
                'packages' => self::startPackages($sub),
                'faqs' => collect((array) $sub->faqs)
                    ->map(fn ($faq) => [
                        'question' => trim((string) data_get($faq, 'question')),
                        'answer' => trim((string) data_get($faq, 'answer')),
                    ])
                    ->filter(fn (array $faq) => $faq['question'] !== '')
                    ->values()
                    ->all(),
            ],
            'reviews' => self::reviewsFor($sub),
            'steps' => collect($category->process ?? [])
                ->map(fn ($step) => [
                    'name' => (string) data_get($step, 'title'),
                    'line' => (string) data_get($step, 'description'),
                ])
                ->values()
                ->all(),
        ];
    }

    /**
     * The work shown on a sub category's page: the portfolio works filed under that sub category.
     *
     * @return list<array{id: int, title: string, type: string, src: string|null, youtube: string|null}>
     */
    private static function gallery(PortfolioSubCategory $album): array
    {
        return Portfolio::query()
            ->ready()
            ->where('sub_category_id', $album->id)
            ->latest()
            ->orderByDesc('id')
            ->get()
            ->map(fn (Portfolio $work) => [
                'id' => $work->id,
                'title' => (string) ($work->alt ?: $work->title),
                'type' => $work->media_type ?? 'image',
                'src' => $work->media_path ? asset('storage/'.$work->media_path) : null,
                'youtube' => $work->youtube_video_id,
            ])
            ->filter(fn (array $work) => $work['type'] === 'youtube' ? (bool) $work['youtube'] : (bool) $work['src'])
            ->values()
            ->all();
    }

    /**
     * Every service and sub category on one page, each with the price of every package.
     * A service without sub categories has nothing to price and is left out.
     *
     * @return list<array<string, mixed>>
     */
    public static function startPriceList(): array
    {
        return self::query()
            ->where('is_active', true)
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get()
            // the place in the CMS order picks the automatic colour, as on the tiles
            ->map(function (self $category, int $position) {
                $tile = $category->startService();
                $subs = $category->startSubCategories()->values();
                $tile['items'] = $subs->map(fn (PortfolioSubCategory $sub) => [
                    'slug' => $sub->slug,
                    'name' => $sub->name,
                    'line' => (string) $sub->description,
                    'packages' => array_map(fn (array $package) => [
                        'slug' => $package['slug'],
                        'name' => $package['name'],
                        'price' => $package['price'],
                        'delivery' => $package['delivery'],
                        'custom' => $package['custom'],
                    ], self::startPackages($sub)),
                ])->all();

                return [...$tile, 'position' => $position];
            })
            ->filter(fn (array $category) => $category['items'] !== [])
            ->values()
            ->all();
    }

    /** @return array{slug: string, name: string, line: string, scene: string|null, color: string|null, icon: string|null, items: list<array{slug: string, name: string, line: string, image: string|null}>} */
    private function startService(): array
    {
        $items = $this->startSubCategories()
            ->map(fn (PortfolioSubCategory $sub) => [
                'slug' => $sub->slug,
                'name' => $sub->name,
                'line' => (string) $sub->description,
                'image' => self::publicMediaUrl($sub->image), // its thumbnail (CMS: Sub Categories)
            ])
            ->values()
            ->all();

        return [
            'slug' => $this->slug,
            'name' => $this->label,
            'line' => (string) $this->description,
            'scene' => $this->scene,
            'color' => $this->tile_color,
            'icon' => IconCatalogue::svg($this->icon),
            'items' => $items,
        ];
    }

    /**
     * @return array<int, array{slug: string, name: string, href: string}>
     */
    public static function servicePageLinks(): array
    {
        return collect(self::configShape())
            ->filter(fn (array $cat) => $cat['is_active'])
            ->map(fn (array $cat, string $slug) => [
                'slug' => $slug,
                'name' => $cat['label'],
                'href' => '/services/'.$slug,
            ])
            ->values()
            ->toArray();
    }
}
