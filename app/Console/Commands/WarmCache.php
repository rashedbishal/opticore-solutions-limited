<?php

namespace App\Console\Commands;

use App\Http\Controllers\SitemapController;
use App\Models\Blog;
use App\Models\Category;
use App\Models\Faq;
use App\Models\JobListing;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Cache;

class WarmCache extends Command
{
    protected $signature = 'cache:warm';

    protected $description = 'Pre-populate all public-facing Redis caches to eliminate cold-hit TTFB spikes';

    public function handle(): int
    {
        $this->line('Warming caches...');

        // 1. Core category config — used on every Inertia page via shared props
        Cache::forget('categories.config-shape');
        Category::configShape();
        $this->line('  ✓ categories.config-shape');

        // 2. Blog index
        $this->warmBlogIndex();

        // 3. Static CMS pages
        $this->warmStaticPages();

        // 4. Sitemap
        $this->warmSitemap();

        $this->info('Cache warm-up complete.');

        return self::SUCCESS;
    }

    private function warmBlogIndex(): void
    {
        Cache::forget('blog.index');
        Cache::remember('blog.index', now()->addMinutes(60), function () {
            return Blog::latest()->get()->map(function ($blog) {
                return [
                    'id' => (string) $blog->id,
                    'title' => $blog->title,
                    'slug' => $blog->slug,
                    'excerpt' => $blog->excerpt ?? substr($blog->content, 0, 120).'...',
                    'content' => $blog->content,
                    'category' => $blog->category,
                    'author' => $blog->author ?? 'Opticore Team',
                    'readTime' => $blog->read_time ?? '5 min read',
                    'publishedAt' => $blog->created_at->format('M j, Y'),
                    'imageUrl' => $blog->image_url,
                ];
            })->toArray();
        });

        $this->line('  ✓ blog.index');
    }

    private function warmSitemap(): void
    {
        Cache::forget('sitemap.xml');
        // Delegate to the controller's build logic by booting it through the app.
        app(SitemapController::class)->index();
        $this->line('  ✓ sitemap.xml');
    }

    private function warmStaticPages(): void
    {
        Cache::forget('career.jobListings');
        Cache::remember('career.jobListings', now()->addMinutes(60), fn () => JobListing::query()
            ->where('is_active', true)
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get(['title', 'location', 'type', 'description'])
            ->toArray());

        Cache::forget('faq.items');
        Cache::remember('faq.items', now()->addMinutes(60), fn () => Faq::query()
            ->where('is_active', true)
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get(['question', 'answer'])
            ->toArray());

        $this->line('  ✓ career.jobListings, faq.items');
    }
}
