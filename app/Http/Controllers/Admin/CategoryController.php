<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreCategoryRequest;
use App\Http\Requests\UpdateCategoryRequest;
use App\Models\Category;
use App\Models\HomeVideo;
use App\Models\Portfolio;
use App\Models\PortfolioSubCategory;
use App\Models\Service;
use App\Support\ConcurrentEdit;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class CategoryController extends Controller
{
    /**
     * Lucide icon keys wired into the public `ServicePageTemplate`'s
     * `iconMap` — keep this list in sync with
     * resources/js/components/Services/ServicePageTemplate.tsx so an admin
     * can never pick an icon the public page doesn't know how to render.
     */
    /**
     * The icons the old website's pages (Hire Us tabs, service page headers) know how to draw; they show a default
     * icon for any other. The CMS picker offers every Lucide icon (App\Support\IconCatalogue).
     */
    public const ALLOWED_ICONS = [
        // Design & creative
        'Palette', 'PenTool', 'Paintbrush', 'Brush', 'Pencil', 'PenLine', 'Wand2', 'Type',
        // Video & media
        'Clapperboard', 'Video', 'Film', 'MonitorPlay', 'Camera', 'ScanLine', 'Play', 'Mic', 'Headphones', 'Radio',
        // Marketing & growth
        'Megaphone', 'Globe', 'Rocket', 'TrendingUp', 'Target', 'BarChart2',
        // Web & digital
        'Smartphone', 'Laptop', 'Monitor', 'Layout', 'AppWindow',
        // 3D & structure
        'Box', 'Layers', 'Layers3', 'BoxSelect', 'Package',
        // Tech
        'Cpu', 'Code2', 'Terminal',
        // General accents
        'Gem', 'Zap', 'Star', 'Lightbulb',
    ];

    /**
     * The animated scenes and brand colours of a service's tile on the "Start now" page; keep in step with
     * resources/js/start-services (art.tsx and data.ts).
     */
    public const SCENES = [
        'design', 'marketing', 'video', '3d', 'web', 'photography',
        'writing', 'app', 'branding', 'audio', 'commerce', 'cloud',
    ];

    public const TILE_COLORS = ['lilac', 'sky', 'purple', 'cloud', 'navy', 'blue'];

    public function index(Request $request): Response
    {
        // the search box finds a category by its name or its slug, among all of them (not only the page on screen)
        $search = trim((string) $request->query('search', ''));

        return Inertia::render('Admin/Category/Index', [
            'search' => $search,
            // how many buttons the new home page's arc shows (active categories that have an icon)
            'homeButtons' => count(Category::homeServiceButtons()),
            'categories' => Category::query()
                ->when($search !== '', function ($query) use ($search) {
                    $like = '%'.addcslashes($search, '\\%_').'%';

                    $query->where(fn ($q) => $q->where('label', 'ilike', $like)->orWhere('slug', 'ilike', $like));
                })
                ->orderBy('sort_order')
                ->orderBy('id')
                ->paginate(10)
                ->withQueryString()
                ->through(fn (Category $category) => [
                    'id' => $category->id,
                    'slug' => $category->slug,
                    'label' => $category->label,
                    'description' => $category->description,
                    'sort_order' => $category->sort_order,
                    'is_active' => $category->is_active,
                ]),
        ]);
    }

    public function create(): Response
    {
        return Inertia::render('Admin/Category/Create');
    }

    public function store(StoreCategoryRequest $request): RedirectResponse
    {
        $validated = $request->validated();
        $base = ! empty($validated['slug']) ? Str::slug($validated['slug']) : Str::slug($validated['label']);
        $validated['slug'] = $this->uniqueSlug($base);

        Category::create($validated);
        $this->flushCategoryCaches($validated['slug']);

        return redirect()->route('admin.categories.index')->with('success', 'Category created.');
    }

    /**
     * Appends a numeric suffix until the slug is unique. Needed because the
     * auto-generated-from-label slug (see Create.tsx) never goes through
     * StoreCategoryRequest's `unique` rule — it's computed after validation.
     */
    private function uniqueSlug(string $base): string
    {
        $slug = $base;
        $suffix = 2;

        while (Category::where('slug', $slug)->exists()) {
            $slug = "{$base}-{$suffix}";
            $suffix++;
        }

        return $slug;
    }

    public function edit(Category $category): Response
    {
        return Inertia::render('Admin/Category/Edit', [
            'category' => [
                'id' => $category->id,
                'slug' => $category->slug,
                'label' => $category->label,
                'description' => $category->description,
                'sort_order' => $category->sort_order,
                'icon' => $category->icon,
                'scene' => $category->scene,
                'tile_color' => $category->tile_color,
                'meta_title' => $category->meta_title,
                'meta_description' => $category->meta_description,
                'og_title' => $category->og_title,
                'og_description' => $category->og_description,
                'is_active' => $category->is_active,
                'process' => $category->process ?? [],
                'version' => ConcurrentEdit::version($category),
            ],
            'scenes' => self::SCENES,
            'tile_colors' => self::TILE_COLORS,
        ]);
    }

    public function update(UpdateCategoryRequest $request, Category $category): RedirectResponse
    {
        ConcurrentEdit::guard($request, $category);

        $validated = $request->validated();

        $category->update($validated);
        $this->flushCategoryCaches($category->slug);

        return redirect()->route('admin.categories.index')->with('success', 'Category updated.');
    }

    public function destroy(Category $category): RedirectResponse
    {
        $inUse = PortfolioSubCategory::where('category_slug', $category->slug)->exists()
            || Portfolio::where('category', $category->slug)->exists();

        if ($inUse) {
            return back()->with('error', 'Cannot delete a category that still has sub-categories or portfolio items.');
        }

        // Deleting a category also deletes its services (and, through them, their order requests), so one that still has
        // services, or a removed service that orders still point at, stays.
        $hasServices = Service::withTrashed()->where('category_id', $category->id)
            ->where(fn ($query) => $query->whereNull('deleted_at')->orWhereHas('orderRequests'))
            ->exists();

        if ($hasServices) {
            return back()->with('error', 'Cannot delete a category that still has services. Delete or move its services first.');
        }

        if (HomeVideo::where('category_id', $category->id)->exists()) {
            return back()->with('error', 'Cannot delete a category that a home page video is attached to.');
        }

        $slug = $category->slug;

        $category->delete();

        $this->flushCategoryCaches($slug);

        return back()->with('success', 'Category deleted.');
    }

    private function flushCategoryCaches(?string $slug = null): void
    {
        Cache::forget('categories.config-shape');
        Cache::forget('categories.service-page-links');
        Cache::forget('home.featuredPortfolios');
        Cache::forget('hire-us.subcategories');
        Cache::forget('sitemap.xml');
        if ($slug !== null) {
            Cache::forget("portfolio.subcategories.{$slug}");
            Cache::forget("categories.service-page.{$slug}");
        }
    }
}
