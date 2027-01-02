<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreBlogRequest;
use App\Http\Requests\UpdateBlogRequest;
use App\Jobs\ConvertPortfolioMedia;
use App\Models\Blog;
use App\Models\Category;
use App\Models\StagedThumbnail;
use App\Support\Blog\BlogContent;
use App\Support\ConcurrentEdit;
use App\Support\Media\PortfolioMediaConverter;
use App\Support\Media\StagedImages;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class BlogController extends Controller
{
    private function deleteImage(?string $path): void
    {
        if (! $path) {
            return;
        }

        // Clean any full URL or '/storage/' prefix to get the relative public disk path
        $cleanedPath = preg_replace('/^.*\/storage\//', '', $path);
        Storage::disk('public')->delete($cleanedPath);
    }

    /** @return array<int, string> */
    private function categoryOptions(): array
    {
        return array_values(array_column(Category::configShape(), 'label'));
    }

    public function index(Request $request): Response
    {
        $search = trim((string) $request->query('search', ''));
        $like = '%'.addcslashes($search, '\\%_').'%';

        return Inertia::render('Admin/Blog/Index', [
            'search' => $search,
            // (each row carries its version: the Edit pop-up on this list saves with it)
            // the search box: title, category or author
            'blogs' => Blog::query()
                ->when($search !== '', fn ($query) => $query->where(fn ($q) => $q
                    ->where('title', 'ilike', $like)
                    ->orWhere('category', 'ilike', $like)
                    ->orWhere('author', 'ilike', $like)))
                ->latest()->paginate(10)->withQueryString()->through(fn (Blog $blog) => [...$blog->toArray(), 'version' => ConcurrentEdit::version($blog)]),
            'categories' => $this->categoryOptions(),
        ]);
    }

    public function create(): Response
    {
        return Inertia::render('Admin/Blog/Create', [
            'categories' => $this->categoryOptions(),
        ]);
    }

    public function store(StoreBlogRequest $request): RedirectResponse
    {
        $validated = $request->validated();
        $validated['content'] = BlogContent::sanitize($validated['content']);

        $validated['slug'] = Str::slug($validated['title']).'-'.uniqid();

        $staged = StagedImages::ready($request->input('staged_image'), ConvertPortfolioMedia::BLOG, 'image');
        unset($validated['image']);
        $cover = ! $staged && $request->hasFile('image') ? $this->checkedCover($request->file('image')) : null;

        $blog = Blog::create($validated);
        app(BlogContent::class)->sync($blog);

        if ($staged) {
            $this->attachStaged($blog, $staged);
        } elseif ($cover) {
            $this->convertCover($blog, $cover);
        }

        Cache::forget('blog.index');
        Cache::forget("blog.show.{$blog->slug}");
        Cache::forget('sitemap.xml');

        // (a cover image was uploaded: stay with the blog, where its status shows)
        if ($cover) {
            return redirect()->route('admin.blogs.edit', $blog)->with('success', 'Blog created. The cover image is being converted; it shows when it is Ready.');
        }

        return redirect()->route('admin.blogs.index')->with('success', 'Blog created.');
    }

    public function edit(Blog $blog): Response
    {
        return Inertia::render('Admin/Blog/Edit', [
            'blog' => [...$blog->toArray(), 'version' => ConcurrentEdit::version($blog)],
            'categories' => $this->categoryOptions(),
        ]);
    }

    public function update(UpdateBlogRequest $request, Blog $blog): RedirectResponse
    {
        ConcurrentEdit::guard($request, $blog);

        $validated = $request->validated();
        $validated['content'] = BlogContent::sanitize($validated['content']);

        // No new file means keep the current picture, not clear it
        $staged = StagedImages::ready($request->input('staged_image'), ConvertPortfolioMedia::BLOG, 'image');
        unset($validated['image'], $validated['remove_image']);

        $cover = ! $staged && $request->hasFile('image') ? $this->checkedCover($request->file('image')) : null;
        $removeCover = ! $staged && ! $cover && $request->boolean('remove_image');

        $blog->update($validated);
        app(BlogContent::class)->sync($blog);

        if ($staged) {
            $this->attachStaged($blog, $staged);
        } elseif ($cover) {
            $this->convertCover($blog, $cover);
        } elseif ($removeCover) {
            $this->removeCover($blog);
        }

        Cache::forget('blog.index');
        Cache::forget("blog.show.{$blog->slug}");
        Cache::forget('sitemap.xml');

        // (a cover image uploaded or removed: stay here, where its status shows)
        if ($cover || $removeCover) {
            return redirect()->route('admin.blogs.edit', $blog)
                ->with('success', $cover ? 'Blog updated. The cover image is being converted; it shows when it is Ready.' : 'Blog updated. The cover image was removed.');
        }

        return redirect()->route('admin.blogs.index')->with('success', 'Blog updated.');
    }

    public function destroy(Blog $blog): RedirectResponse
    {
        // Delete associated image (and an upload still waiting to be converted)
        $this->deleteImage($blog->image);

        if ($blog->image_source) {
            Storage::disk('local')->delete($blog->image_source);
        }

        // (the pictures inside its content go too)
        app(BlogContent::class)->removeAll($blog);

        $blog->delete();

        Cache::forget('blog.index');
        Cache::forget("blog.show.{$blog->slug}");
        Cache::forget('sitemap.xml');

        return back()->with('success', 'Blog deleted.');
    }

    /** The cover must be a picture (of any format but SVG); anything else is refused. */
    /** Picking a cover in the form: kept and queued for conversion at once; saving the form attaches it. */
    public function stageCover(Request $request): JsonResponse
    {
        return StagedImages::stage($request, ConvertPortfolioMedia::BLOG, 'The cover image must be a picture, not a video.');
    }

    /** Where one picked cover stands. */
    public function stagedCoverStatus(StagedThumbnail $staged): JsonResponse
    {
        return StagedImages::state($staged);
    }

    private function attachStaged(Blog $blog, StagedThumbnail $staged): void
    {
        StagedImages::attach($blog, $staged, ['path' => 'image', 'status' => 'image_status', 'error' => 'image_error', 'source' => 'image_source', 'prefix' => '/storage/']);
    }

    private function checkedCover(UploadedFile $file): UploadedFile
    {
        if (PortfolioMediaConverter::kindOf($file, 'image') !== PortfolioMediaConverter::IMAGE) {
            throw ValidationException::withMessages(['image' => 'The cover image must be a picture, not a video.']);
        }

        return $file;
    }

    /** Keeps the upload and queues its conversion; the old cover stays until the new one is Ready. */
    private function convertCover(Blog $blog, UploadedFile $file): void
    {
        // (a replaced upload that is still waiting is no longer needed)
        if ($blog->image_source) {
            Storage::disk('local')->delete($blog->image_source);
        }

        $source = PortfolioMediaConverter::keepUpload($file);
        $blog->update(['image_status' => 'processing', 'image_error' => null, 'image_source' => $source]);

        ConvertPortfolioMedia::dispatch(ConvertPortfolioMedia::BLOG, $blog->id, $source)->afterCommit();
    }

    /** Takes the cover away (and any conversion still waiting). */
    private function removeCover(Blog $blog): void
    {
        $image = $blog->image;
        $waiting = $blog->image_source;

        $blog->update(['image' => null, 'image_status' => null, 'image_error' => null, 'image_source' => null]);

        $this->deleteImage($image);

        if ($waiting) {
            Storage::disk('local')->delete($waiting);
        }
    }
}
