<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Jobs\ConvertPortfolioMedia;
use App\Models\Category;
use App\Models\ClientReview;
use App\Models\Portfolio;
use App\Models\PortfolioSubCategory;
use App\Models\Service;
use App\Models\StagedThumbnail;
use App\Support\ConcurrentEdit;
use App\Support\Media\PortfolioMediaConverter;
use App\Support\Media\StagedImages;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class PortfolioSubCategoryController extends Controller
{
    private const ALLOWED_ICONS = [
        'Palette', 'Clock', 'MessageSquare', 'FileText', 'Shield', 'CheckCircle',
        'Star', 'Zap', 'Globe', 'Repeat', 'Layers', 'Crown', 'FileCode',
        'Headset', 'DollarSign', 'PenLine', 'RotateCcw', 'Info', 'User',
    ];

    private const DEFAULT_DESCRIPTION_POINTS = [
        ['label' => 'Custom Designs', 'icon' => 'Palette'],
        ['label' => 'Fast Turnaround', 'icon' => 'Clock'],
        ['label' => 'Expert Consultation', 'icon' => 'MessageSquare'],
        ['label' => 'Source Files Included', 'icon' => 'FileText'],
        ['label' => 'Commercial License', 'icon' => 'Shield'],
        ['label' => 'Revisions Guaranteed', 'icon' => 'CheckCircle'],
    ];

    /**
     * The address is what gets saved ("Video Editing" becomes video-editing, or comes from the name when none is typed),
     * so that is what must be unique; checking what was typed let a clash through to the database as a 500.
     */
    private function useFinalSlug(Request $request): void
    {
        $typed = $request->input('slug');
        $name = $request->input('name');
        $source = is_string($typed) && trim($typed) !== '' ? $typed : (is_string($name) ? $name : '');

        $request->merge(['slug' => Str::slug($source)]);
    }

    /** @return array<string, string> */
    private function categoryOptions(): array
    {
        return array_map(fn (array $cat) => $cat['label'], Category::configShape());
    }

    public function index(Request $request): Response
    {
        $categories = Category::configShape();
        $search = trim((string) $request->query('search', ''));
        $like = '%'.addcslashes($search, '\\%_').'%';

        // (a sub category stores its category's slug: find the categories whose name matches the search too)
        $matchingSlugs = $search === '' ? [] : array_keys(array_filter(
            $categories,
            fn (array $category) => mb_stripos($category['label'], $search) !== false,
        ));

        $subCategories = PortfolioSubCategory::query()
            // the search box: sub category name, category or slug
            ->when($search !== '', fn ($query) => $query->where(fn ($q) => $q
                ->where('name', 'ilike', $like)
                ->orWhere('slug', 'ilike', $like)
                ->orWhere('category_slug', 'ilike', $like)
                ->orWhereIn('category_slug', $matchingSlugs)))
            ->orderBy('category_slug')
            ->orderBy('sort_order')
            ->orderBy('name')
            ->withCount('portfolios')
            ->paginate(10)
            ->withQueryString()
            ->through(fn (PortfolioSubCategory $s) => [
                'id' => $s->id,
                'category_slug' => $s->category_slug,
                'category_label' => $categories[$s->category_slug]['label'] ?? $s->category_slug,
                'name' => $s->name,
                'slug' => $s->slug,
                'description' => $s->description,
                'image' => $s->image,
                'image_status' => $s->image_status,
                'sort_order' => $s->sort_order,
                'portfolios_count' => $s->portfolios_count,
            ]);

        return Inertia::render('Admin/PortfolioSubCategory/Index', [
            'search' => $search,
            'categories' => $this->categoryOptions(),
            'subCategories' => $subCategories,
        ]);
    }

    public function create(): Response
    {
        return Inertia::render('Admin/PortfolioSubCategory/Create', [
            'categories' => $this->categoryOptions(),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $categoryKeys = array_keys(Category::configShape());
        $this->useFinalSlug($request);

        $validated = $request->validate([
            'category_slug' => ['required', 'string', 'in:'.implode(',', $categoryKeys)],
            'name' => ['required', 'string', 'max:100'],
            'slug' => ['required', 'string', 'max:120', 'unique:portfolio_sub_categories,slug'],
            'description' => ['nullable', 'string', 'max:255'],
            'meta_title' => ['nullable', 'string', 'max:160'],
            'meta_description' => ['nullable', 'string', 'max:320'],
            'og_title' => ['nullable', 'string', 'max:160'],
            'og_description' => ['nullable', 'string', 'max:320'],
            'image' => ['nullable', 'file'],
            'staged_image' => ['nullable', 'integer', 'exists:staged_thumbnails,id'],
            'sort_order' => ['nullable', 'integer', 'min:0', 'max:9999'],
        ], [], ['image' => 'thumbnail']);

        $validated['slug'] = ($validated['slug'] ?? null)
            ? Str::slug($validated['slug'])
            : Str::slug($validated['name']);

        $staged = $this->readyStaged($validated['staged_image'] ?? null);
        unset($validated['image'], $validated['staged_image']);
        $thumbnail = ! $staged && $request->hasFile('image') ? $this->checkedThumbnail($request->file('image')) : null;

        $subCategory = PortfolioSubCategory::create($validated);

        if ($staged) {
            $this->attachStaged($subCategory, $staged);
        } elseif ($thumbnail) {
            $this->convertThumbnail($subCategory, $thumbnail);
        }

        Cache::forget('portfolio.categories.index');
        Cache::forget('home.featuredPortfolios');
        Cache::forget("portfolio.subcategories.{$validated['category_slug']}");
        Cache::forget('hire-us.subcategories');
        Cache::forget("hire-us.siblings.{$validated['category_slug']}");
        Cache::forget('hire-us.recommended-pool');
        Cache::forget('admin.task.sub-category-options');
        Cache::forget('sitemap.xml');

        return redirect()->route('admin.sub-categories.edit', $subCategory)
            ->with('success', 'Sub-category created. Now add its FAQs and gallery.'.($thumbnail ? ' The thumbnail is being converted; it shows when it is Ready.' : ''));
    }

    public function edit(PortfolioSubCategory $subCategory): Response
    {
        $gallery = $subCategory->portfolios()
            ->latest()
            ->get()
            ->map(fn (Portfolio $p) => [
                'id' => $p->id,
                'media_path' => $p->media_path ? asset('storage/'.$p->media_path) : null,
                'media_type' => $p->media_type ?? 'image',
                'youtube_video_id' => $p->youtube_video_id,
                'alt' => $p->alt,
                'status' => $p->status,
                'error' => $p->error,
            ])
            ->values();

        return Inertia::render('Admin/PortfolioSubCategory/Edit', [
            'subCategory' => [
                'version' => ConcurrentEdit::version($subCategory),
                'id' => $subCategory->id,
                'category_slug' => $subCategory->category_slug,
                'name' => $subCategory->name,
                'slug' => $subCategory->slug,
                'description' => $subCategory->description,
                'meta_title' => $subCategory->meta_title,
                'meta_description' => $subCategory->meta_description,
                'og_title' => $subCategory->og_title,
                'og_description' => $subCategory->og_description,
                'image_url' => $subCategory->image ? asset('storage/'.$subCategory->image) : null,
                'image_status' => $subCategory->image_status,
                'image_error' => $subCategory->image_error,
                'sort_order' => $subCategory->sort_order,
                'plans' => (static function (array $stored): array {
                    $default = ['price' => '', 'delivery' => '', 'features' => []];

                    return [
                        'basic' => array_merge($default, $stored['basic'] ?? []),
                        'standard' => array_merge($default, $stored['standard'] ?? []),
                        'premium' => array_merge($default, $stored['premium'] ?? []),
                    ];
                })($subCategory->plans ?? []),
                'faqs' => $subCategory->faqs ?? [],
                'description_points' => $subCategory->description_points ?? self::DEFAULT_DESCRIPTION_POINTS,
                'gallery' => $gallery,
            ],
            'categories' => $this->categoryOptions(),
            'allowed_icons' => self::ALLOWED_ICONS,
        ]);
    }

    public function update(Request $request, PortfolioSubCategory $subCategory): RedirectResponse
    {
        ConcurrentEdit::guard($request, $subCategory);

        $categoryKeys = array_keys(Category::configShape());
        $this->useFinalSlug($request);

        $validated = $request->validate([
            'category_slug' => ['required', 'string', 'in:'.implode(',', $categoryKeys)],
            'name' => ['required', 'string', 'max:100'],
            'slug' => [
                'required',
                'string',
                'max:120',
                Rule::unique('portfolio_sub_categories', 'slug')->ignore($subCategory->id),
            ],
            'description' => ['nullable', 'string', 'max:255'],
            'meta_title' => ['nullable', 'string', 'max:160'],
            'meta_description' => ['nullable', 'string', 'max:320'],
            'og_title' => ['nullable', 'string', 'max:160'],
            'og_description' => ['nullable', 'string', 'max:320'],
            'image' => ['nullable', 'file'],
            'staged_image' => ['nullable', 'integer', 'exists:staged_thumbnails,id'],
            'remove_image' => ['nullable', 'boolean'],
            'sort_order' => ['nullable', 'integer', 'min:0', 'max:9999'],
            'plans' => ['nullable', 'array'],
            'plans.basic' => ['nullable', 'array'],
            'plans.basic.price' => ['nullable', 'string', 'max:50'],
            'plans.basic.delivery' => ['nullable', 'string', 'max:50'],
            'plans.basic.features' => ['nullable', 'array', 'min:1'],
            'plans.basic.features.*' => ['string', 'max:200'],
            'plans.standard' => ['nullable', 'array'],
            'plans.standard.price' => ['nullable', 'string', 'max:50'],
            'plans.standard.delivery' => ['nullable', 'string', 'max:50'],
            'plans.standard.features' => ['nullable', 'array', 'min:1'],
            'plans.standard.features.*' => ['string', 'max:200'],
            'plans.premium' => ['nullable', 'array'],
            'plans.premium.price' => ['nullable', 'string', 'max:50'],
            'plans.premium.delivery' => ['nullable', 'string', 'max:50'],
            'plans.premium.features' => ['nullable', 'array', 'min:1'],
            'plans.premium.features.*' => ['string', 'max:200'],
            'faqs' => ['nullable', 'array'],
            'faqs.*.question' => ['required_with:faqs.*', 'string', 'max:500'],
            'faqs.*.answer' => ['required_with:faqs.*', 'string', 'max:2000'],
            // the form no longer edits these two; what is stored stays unless they are sent
            'description_points' => ['sometimes', 'array', 'size:6'],
            'description_points.*.label' => ['required', 'string', 'max:100'],
            'description_points.*.icon' => ['required', 'string', Rule::in(self::ALLOWED_ICONS)],
        ], [], ['image' => 'thumbnail']);

        $validated['slug'] = ($validated['slug'] ?? null)
            ? Str::slug($validated['slug'])
            : Str::slug($validated['name']);

        // an upload form leaves an empty list out altogether: no questions sent means they were all removed
        $validated['faqs'] ??= [];

        $staged = $this->readyStaged($validated['staged_image'] ?? null);
        unset($validated['image'], $validated['remove_image'], $validated['staged_image']);
        $thumbnail = ! $staged && $request->hasFile('image') ? $this->checkedThumbnail($request->file('image')) : null;
        $removeThumbnail = ! $staged && ! $thumbnail && $request->boolean('remove_image');

        $oldCategorySlug = $subCategory->category_slug;

        DB::transaction(function () use ($subCategory, $validated, $oldCategorySlug, $thumbnail, $removeThumbnail, $staged) {
            $subCategory->update($validated);

            if ($staged) {
                $this->attachStaged($subCategory, $staged);
            } elseif ($thumbnail) {
                $this->convertThumbnail($subCategory, $thumbnail);
            } elseif ($removeThumbnail) {
                $this->removeThumbnail($subCategory);
            }

            // its services belong to the same category (their public address is /services/{category}/{sub}/{service})
            if ($oldCategorySlug !== $subCategory->category_slug) {
                $categoryId = Category::query()->where('slug', $subCategory->category_slug)->value('id');
                // (one by one: each move is written to the audit trail)
                Service::withTrashed()->where('sub_category_id', $subCategory->id)->get()
                    ->each(fn (Service $service) => $service->update(['category_id' => $categoryId]));
            }
        });

        Cache::forget('portfolio.categories.index');
        Cache::forget('home.featuredPortfolios');
        Cache::forget("portfolio.subcategories.{$subCategory->category_slug}");
        Cache::forget('hire-us.subcategories');
        Cache::forget("hire-us.siblings.{$subCategory->category_slug}");
        Cache::forget('hire-us.recommended-pool');
        Cache::forget('admin.task.sub-category-options');
        Cache::forget('sitemap.xml');
        if ($oldCategorySlug !== $subCategory->category_slug) {
            Cache::forget("portfolio.subcategories.{$oldCategorySlug}");
            Cache::forget("hire-us.siblings.{$oldCategorySlug}");
        }

        // (a thumbnail that was uploaded or removed: stay here, where its status shows)
        if ($thumbnail || $removeThumbnail) {
            return redirect()->route('admin.sub-categories.edit', $subCategory->fresh())
                ->with('success', $thumbnail ? 'Sub-category updated. The thumbnail is being converted; it shows when it is Ready.' : 'Sub-category updated. The thumbnail was removed.');
        }

        return redirect()->route('admin.sub-categories.index')
            ->with('success', 'Sub-category updated.');
    }

    public function destroy(PortfolioSubCategory $subCategory): RedirectResponse
    {
        $categorySlug = $subCategory->category_slug;

        // A service of this sub category would be left without one and its page and checkout address would break.
        if (Service::where('sub_category_id', $subCategory->id)->exists()) {
            return back()->with('error', 'Cannot delete a sub-category that still has services. Delete or move its services first.');
        }

        // The records first, in one go; the files only once they are really gone.
        $files = collect([$subCategory->image])
            ->merge($subCategory->portfolios()->pluck('media_path'))
            ->merge(ClientReview::where('sub_category_id', $subCategory->id)->pluck('image_path'))
            ->filter()
            ->all();

        $waiting = collect([$subCategory->image_source])->merge($subCategory->portfolios()->pluck('source_path'))->filter()->all();

        DB::transaction(function () use ($subCategory) {
            // one by one, so what is removed is written to the audit trail (the database would cascade the reviews silently)
            $subCategory->portfolios()->get()->each->delete();
            ClientReview::where('sub_category_id', $subCategory->id)->get()->each->delete();
            $subCategory->delete();
        });

        Storage::disk('public')->delete($files);
        // (uploads still waiting to be converted)
        Storage::disk('local')->delete($waiting);

        Cache::forget('portfolio.categories.index');
        Cache::forget('home.featuredPortfolios');
        Cache::forget("portfolio.subcategories.{$categorySlug}");
        Cache::forget('hire-us.subcategories');
        Cache::forget("hire-us.siblings.{$categorySlug}");
        Cache::forget('hire-us.recommended-pool');
        Cache::forget('admin.task.sub-category-options');
        Cache::forget('sitemap.xml');

        return back()->with('success', 'Sub-category deleted.');
    }

    public function galleryStore(Request $request, PortfolioSubCategory $subCategory): RedirectResponse
    {
        $request->validate([
            // a picture or video file, or a YouTube link
            'media' => ['nullable', 'required_without:youtube_url', 'file'],
            'youtube_url' => [
                'nullable', 'required_without:media', 'string', 'max:255',
                'regex:/^(https?:\/\/)?(www\.)?(youtube\.com\/(watch\?v=|embed\/|shorts\/)|youtu\.be\/)[\w\-]{11}/',
            ],
            'caption' => ['nullable', 'string', 'max:255'],
        ]);

        $caption = $request->filled('caption') ? $request->input('caption') : $subCategory->name;
        $file = $request->file('media');

        if ($file === null) {
            preg_match('/(?:v=|embed\/|shorts\/|youtu\.be\/)([\w\-]{11})/', (string) $request->input('youtube_url'), $match);

            $media = ['media_path' => null, 'media_type' => 'youtube', 'youtube_video_id' => $match[1] ?? null];
        } else {
            // a picture or a video of any format: it is converted in the background and goes live when it is Ready
            $mediaType = PortfolioMediaConverter::kindOf($file);
            $media = [
                'media_path' => null, 'media_type' => $mediaType, 'youtube_video_id' => null,
                'status' => 'processing', 'source_path' => PortfolioMediaConverter::keepUpload($file),
            ];
        }

        $work = Portfolio::create([
            'title' => $caption,
            'category' => $subCategory->category_slug,
            'sub_category_id' => $subCategory->id,
            'alt' => $caption,
            ...$media,
        ]);

        if ($file !== null) {
            ConvertPortfolioMedia::dispatch(ConvertPortfolioMedia::GALLERY, $work->id, $media['source_path'])->afterCommit();
        }

        Cache::forget('portfolio.categories.index');
        Cache::forget('home.featuredPortfolios');
        Cache::forget("portfolio.subcategories.{$subCategory->category_slug}");
        Cache::forget('hire-us.subcategories');
        Cache::forget("hire-us.siblings.{$subCategory->category_slug}");

        return back()->with('success', $file === null ? 'Added to the gallery.' : 'Uploaded. It is being converted; it goes live when it shows Ready.');
    }

    public function galleryDestroy(PortfolioSubCategory $subCategory, Portfolio $portfolio): RedirectResponse
    {
        abort_if($portfolio->sub_category_id !== $subCategory->id, 404);

        if ($portfolio->media_path) {
            Storage::disk('public')->delete($portfolio->media_path);
        }

        if ($portfolio->source_path) {
            Storage::disk('local')->delete($portfolio->source_path);
        }

        $portfolio->delete();

        Cache::forget('portfolio.categories.index');
        Cache::forget('home.featuredPortfolios');
        Cache::forget("portfolio.subcategories.{$subCategory->category_slug}");
        Cache::forget('hire-us.subcategories');
        Cache::forget("hire-us.siblings.{$subCategory->category_slug}");

        return back()->with('success', 'Media removed from gallery.');
    }

    /** Picking a thumbnail in the form: kept and queued for conversion at once; saving the form attaches it. */
    public function stageThumbnail(Request $request): JsonResponse
    {
        return StagedImages::stage($request, ConvertPortfolioMedia::THUMBNAIL, 'The thumbnail must be a picture, not a video.');
    }

    /** Where one picked thumbnail stands (the form asks every two seconds while it is Processing). */
    public function stagedThumbnailStatus(StagedThumbnail $staged): JsonResponse
    {
        return StagedImages::state($staged);
    }

    private function readyStaged(mixed $id): ?StagedThumbnail
    {
        return StagedImages::ready($id, ConvertPortfolioMedia::THUMBNAIL, 'image');
    }

    private function attachStaged(PortfolioSubCategory $subCategory, StagedThumbnail $staged): void
    {
        StagedImages::attach($subCategory, $staged, ['path' => 'image', 'status' => 'image_status', 'error' => 'image_error', 'source' => 'image_source', 'prefix' => '']);
    }

    /** The thumbnail must be a picture (of any format but SVG); anything else is refused. */
    private function checkedThumbnail(UploadedFile $file): UploadedFile
    {
        if (PortfolioMediaConverter::kindOf($file, 'image') !== PortfolioMediaConverter::IMAGE) {
            throw ValidationException::withMessages(['image' => 'The thumbnail must be a picture, not a video.']);
        }

        return $file;
    }

    /** Keeps the upload and queues its conversion; the old thumbnail stays until the new one is Ready. */
    private function convertThumbnail(PortfolioSubCategory $subCategory, UploadedFile $file): void
    {
        // (a replaced upload that is still waiting is no longer needed)
        if ($subCategory->image_source) {
            Storage::disk('local')->delete($subCategory->image_source);
        }

        $source = PortfolioMediaConverter::keepUpload($file);
        $subCategory->update(['image_status' => 'processing', 'image_error' => null, 'image_source' => $source]);

        ConvertPortfolioMedia::dispatch(ConvertPortfolioMedia::THUMBNAIL, $subCategory->id, $source)->afterCommit();
    }

    /** Takes the thumbnail away (and any conversion still waiting), so the sub category has none. */
    private function removeThumbnail(PortfolioSubCategory $subCategory): void
    {
        $image = $subCategory->image;
        $waiting = $subCategory->image_source;

        $subCategory->update(['image' => null, 'image_status' => null, 'image_error' => null, 'image_source' => null]);

        DB::afterCommit(function () use ($image, $waiting) {
            if ($image) {
                Storage::disk('public')->delete($image);
            }

            if ($waiting) {
                Storage::disk('local')->delete($waiting);
            }
        });
    }
}
