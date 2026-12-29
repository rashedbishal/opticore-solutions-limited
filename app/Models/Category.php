<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use App\Support\IconCatalogue;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;

/**
 * @property array<int, array<string, mixed>>|null $sub_services
 */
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
        'color',
        'scene',
        'tile_color',
        'long_description',
        'headings',
        'sub_services',
        'reasons',
        'process',
        'is_active',
        'floating_card_enabled',
        'floating_card_title',
        'floating_card_description',
        'floating_card_image',
        'floating_card_thumb',
        'floating_card_sort_order',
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
            'headings' => 'array',
            'sub_services' => 'array',
            'reasons' => 'array',
            'process' => 'array',
            'is_active' => 'boolean',
            'floating_card_enabled' => 'boolean',
            'floating_card_sort_order' => 'integer',
        ];
    }

    /**
     * @return HasMany<CategoryPortfolioItem, $this>
     */
    public function portfolioItems(): HasMany
    {
        return $this->hasMany(CategoryPortfolioItem::class)->orderBy('sort_order')->orderBy('id');
    }

    /**
     * What the public service page receives. The ONE place that builds it: the page's controller and the cache warm-up
     * both store it under the same cache key, and when each had its own copy they drifted apart (the warm-up cached a
     * Collection and an old address), and the server-rendered page crashed on `service.portfolio.map`.
     *
     * @return array<string, mixed>
     */
    public function servicePagePayload(): array
    {
        return [
            'name' => $this->label,
            'shortDescription' => $this->description,
            'metaTitle' => $this->meta_title,
            'metaDescription' => $this->meta_description,
            'ogTitle' => $this->og_title,
            'ogDescription' => $this->og_description,
            'longDescription' => $this->long_description,
            'href' => '/old-web/'.$this->slug,
            'icon' => $this->icon,
            'subServices' => $this->sub_services ?? [],
            'headings' => $this->headings,
            'reasons' => $this->reasons ?? [],
            'process' => $this->process ?? [],
            // a plain list (never a Collection, never keyed): the page calls .map() on it
            'portfolio' => $this->portfolioItems->map(fn (CategoryPortfolioItem $item): array => [
                'title' => $item->title,
                'category' => $item->category,
                'description' => $item->description,
                'alt' => $item->alt,
                'image' => str_starts_with($item->image, '/') || str_starts_with($item->image, 'http')
                    ? $item->image
                    : asset('storage/'.$item->image),
            ])->values()->all(),
        ];
    }

    /**
     * Cached category list keyed by slug, in the same shape as the former
     * config('portfolio.categories') array. `icon`/`color` are additive —
     * consumers that only destructure `label`/`description` are unaffected.
     *
     * @return array<string, array{label: string, description: string|null, meta_title: string|null, meta_description: string|null, og_title: string|null, og_description: string|null, icon: string|null, color: string|null, is_active: bool}>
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
                        'color' => $category->color,
                        'is_active' => $category->is_active,
                    ],
                ])
                ->toArray();
        });
    }

    /**
     * Cached list of categories enabled as homepage floating cards, ordered
     * by `floating_card_sort_order` then `id`. Returns only categories that
     * have both the enabled flag set and an image uploaded.
     *
     * @return array<int, array{id: int, category: string, title: string, description: string, image: string, thumb: string, href: string}>
     */
    public static function floatingCards(): array
    {
        return Cache::remember('categories.floating-cards', now()->addMinutes(60), function () {
            return self::query()
                ->where('floating_card_enabled', true)
                ->whereNotNull('floating_card_image')
                ->orderBy('floating_card_sort_order')
                ->orderBy('id')
                ->get()
                ->map(fn (Category $category) => [
                    'id' => $category->id,
                    'category' => $category->label,
                    'title' => $category->floating_card_title ?? $category->label,
                    'description' => $category->floating_card_description ?? $category->description ?? '',
                    'image' => asset('storage/'.$category->floating_card_image),
                    'thumb' => $category->floating_card_thumb
                        ? asset('storage/'.$category->floating_card_thumb)
                        : asset('storage/'.$category->floating_card_image),
                    'href' => '/old-web/portfolio/'.$category->slug,
                ])
                ->values()
                ->toArray();
        });
    }

    /**
     * Cached category cards for the public `/portfolio` landing page.
     * Cover order: floating-card image, then Selected Work gallery, then
     * latest exhibit stills — so the cards stay visual even when a
     * dedicated cover hasn't been uploaded yet.
     *
     * @return array<int, array{slug: string, label: string, description: string|null, icon: string|null, color: string|null, cover: string|null, previews: list<string>, sub_categories_count: int, portfolios_count: int}>
     */
    public static function portfolioIndex(): array
    {
        return Cache::remember('portfolio.categories.index', now()->addMinutes(60), function () {
            $configCategories = self::configShape();
            $slugs = array_keys($configCategories);

            $subCategoryCounts = PortfolioSubCategory::query()
                ->selectRaw('category_slug, COUNT(*) as aggregate')
                ->groupBy('category_slug')
                ->pluck('aggregate', 'category_slug');

            $portfolioCounts = Portfolio::query()
                ->selectRaw('category, COUNT(*) as aggregate')
                ->groupBy('category')
                ->pluck('aggregate', 'category');

            $models = self::query()
                ->whereIn('slug', $slugs)
                ->with('portfolioItems')
                ->get()
                ->keyBy('slug');

            $exhibits = Portfolio::query()
                ->whereIn('category', $slugs)
                ->whereNotNull('media_path')
                ->latest()
                ->get(['category', 'media_path', 'media_type', 'alt', 'title'])
                ->groupBy('category');

            return collect($configCategories)
                ->map(function (array $data, string $slug) use ($models, $subCategoryCounts, $portfolioCounts, $exhibits) {
                    $visuals = self::cardVisuals(
                        $models->get($slug),
                        $exhibits->get($slug) ?? collect(),
                    );

                    return [
                        'slug' => $slug,
                        'label' => $data['label'],
                        'description' => $data['description'],
                        'icon' => $data['icon'] ?? null,
                        'color' => $data['color'] ?? null,
                        'cover' => $visuals['cover'],
                        'previews' => $visuals['previews'],
                        'sub_categories_count' => (int) ($subCategoryCounts[$slug] ?? 0),
                        'portfolios_count' => (int) ($portfolioCounts[$slug] ?? 0),
                    ];
                })
                ->values()
                ->toArray();
        });
    }

    /**
     * @param  Collection<int, Portfolio>  $exhibits
     * @return array{cover: string|null, previews: list<string>}
     */
    private static function cardVisuals(?self $category, Collection $exhibits): array
    {
        $images = [];

        if ($category?->floating_card_image) {
            $images[] = self::publicMediaUrl($category->floating_card_image);
        } elseif ($category?->floating_card_thumb) {
            $images[] = self::publicMediaUrl($category->floating_card_thumb);
        }

        if ($category !== null) {
            foreach ($category->portfolioItems as $item) {
                $url = self::publicMediaUrl($item->image);

                if ($url !== null && ! in_array($url, $images, true)) {
                    $images[] = $url;
                }

                if (count($images) >= 4) {
                    break;
                }
            }
        }

        if (count($images) < 4) {
            foreach ($exhibits as $exhibit) {
                if (($exhibit->media_type ?? 'image') === 'video') {
                    continue;
                }

                $url = self::publicMediaUrl($exhibit->media_path);

                if ($url !== null && ! in_array($url, $images, true)) {
                    $images[] = $url;
                }

                if (count($images) >= 4) {
                    break;
                }
            }
        }

        $images = array_values(array_filter($images));

        return [
            'cover' => $images[0] ?? null,
            'previews' => array_slice($images, 1, 3),
        ];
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
        $albums = PortfolioSubCategory::query()->get(['id', 'category_slug', 'slug', 'name', 'image'])->groupBy('category_slug');

        return self::query()
            ->where('is_active', true)
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get()
            ->map(function (self $category) use ($albums): array {
                $tile = $category->startService();
                $stored = collect($category->sub_services)->values()->all();
                $mine = $albums->get($category->slug, collect());

                // each sub service carries the thumbnail of its portfolio sub category
                foreach ($tile['items'] as $index => $item) {
                    $album = self::albumFor($mine, $item, (string) data_get($stored[$index], 'gallery'));
                    $tile['items'][$index]['image'] = self::publicMediaUrl($album?->image);
                }

                return $tile;
            })
            ->values()
            ->all();
    }

    /**
     * One package's price. A package has a single price; entries saved when there were separate prices for companies and for
     * individuals still show the company price, or else the individual one.
     *
     * @param  array<string, mixed>  $item
     */
    public static function packagePrice(array $item, string $tier): string
    {
        foreach (['price', 'price_company', 'price_individual'] as $key) {
            $value = trim((string) data_get($item, "packages.{$tier}.{$key}"));

            if ($value !== '') {
                return $value;
            }
        }

        return '';
    }

    /** The package sizes a sub service can be bought in; a custom quote sits beside them. */
    public const PACKAGE_TIERS = ['basic', 'advanced', 'premium'];

    /**
     * One sub service's details page, or null when there is no such page.
     *
     * @return array{category: array<string, mixed>, position: int, service: array<string, mixed>, steps: list<array{name: string, line: string}>}|null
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
        $tile = $category->startService();
        $index = array_search($serviceSlug, array_column($tile['items'], 'slug'), true);

        if ($index === false) {
            return null;
        }

        $item = collect($category->sub_services)->values()->all()[$index];
        $lines = fn (string $key): array => collect(preg_split('/\R/', (string) data_get($item, $key)))
            ->map(fn (string $line) => trim($line))
            ->filter()
            ->values()
            ->all();
        $text = fn (string $key): string => trim((string) data_get($item, $key));

        return [
            'category' => $tile,
            'position' => (int) $position,
            'gallery' => self::gallery($category->slug, $tile['items'][$index], (string) data_get($item, 'gallery')),
            'search' => $categories
                ->map(function (self $other) {
                    $tile = $other->startService();

                    return ['slug' => $tile['slug'], 'name' => $tile['name'], 'items' => $tile['items']];
                })
                ->filter(fn (array $group) => $group['items'] !== [])
                ->values()
                ->all(),
            'service' => [
                ...$tile['items'][$index],
                'overview' => $text('overview'),
                'includes' => $lines('includes'),
                'packages' => array_map(fn (string $tier) => [
                    'tier' => $tier,
                    'summary' => $text("packages.{$tier}.summary"),
                    'price' => self::packagePrice($item, $tier),
                    'delivery' => $text("packages.{$tier}.delivery"),
                    'revisions' => $text("packages.{$tier}.revisions"),
                    'features' => $lines("packages.{$tier}.features"),
                ], self::PACKAGE_TIERS),
            ],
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
     * The portfolio sub category a sub service belongs with: the one picked for it in the CMS, or else the one of the
     * same name.
     *
     * @param  Collection<int, PortfolioSubCategory>  $albums  those of the sub service's category
     * @param  array{slug: string, name: string, line: string}  $service
     */
    private static function albumFor(Collection $albums, array $service, string $picked): ?PortfolioSubCategory
    {
        return $picked !== ''
            ? $albums->firstWhere('slug', $picked)
            : $albums->first(fn (PortfolioSubCategory $album) => $album->slug === $service['slug']
                || Str::slug($album->name) === $service['slug']);
    }

    /**
     * The work shown for a sub service: everything in its portfolio sub category (albumFor()).
     *
     * @param  array{slug: string, name: string, line: string}  $service
     * @return list<array{id: int, title: string, type: string, src: string|null, youtube: string|null}>
     */
    private static function gallery(string $categorySlug, array $service, string $picked): array
    {
        $albums = PortfolioSubCategory::query()->where('category_slug', $categorySlug)->get(['id', 'slug', 'name']);
        $album = self::albumFor($albums, $service, $picked);

        if ($album === null) {
            return [];
        }

        return Portfolio::query()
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
     * Every service and sub service on one page, each with the price of every package.
     * A category without sub services has nothing to price and is left out.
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
                $stored = collect($category->sub_services)->values();
                $tile['items'] = array_map(fn (array $item, int $index) => [
                    ...$item,
                    'packages' => array_map(fn (string $tier) => [
                        'tier' => $tier,
                        'price' => self::packagePrice($stored[$index], $tier),
                        'delivery' => trim((string) data_get($stored[$index], "packages.{$tier}.delivery")),
                        'revisions' => trim((string) data_get($stored[$index], "packages.{$tier}.revisions")),
                    ], self::PACKAGE_TIERS),
                ], $tile['items'], array_keys($tile['items']));

                return [...$tile, 'position' => $position];
            })
            ->filter(fn (array $category) => $category['items'] !== [])
            ->values()
            ->all();
    }

    /** @return array{slug: string, name: string, line: string, scene: string|null, color: string|null, icon: string|null, items: list<array{slug: string, name: string, line: string}>} */
    private function startService(): array
    {
        $taken = [];
        $items = [];

        foreach (collect($this->sub_services)->values()->all() as $index => $item) {
            $title = (string) data_get($item, 'title');
            // A title with no latin letters has no slug of its own, and two titles may share one.
            $slug = Str::slug($title) ?: 'service-'.($index + 1);
            $slug = in_array($slug, $taken, true) ? $slug.'-'.($index + 1) : $slug;
            $taken[] = $slug;
            $items[] = ['slug' => $slug, 'name' => $title, 'line' => (string) data_get($item, 'description')];
        }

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
                'href' => '/old-web/'.$slug,
            ])
            ->values()
            ->toArray();
    }
}
