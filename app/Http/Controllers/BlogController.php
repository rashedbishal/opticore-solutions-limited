<?php

namespace App\Http\Controllers;

use App\Models\Blog;
use App\Models\Category;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class BlogController extends Controller
{
    /**
     * The posts of the listing page, as cached under `blog.index`. The one definition of their shape: `cache:warm`
     * fills the same key.
     *
     * @return array<int, array<string, mixed>>
     */
    public static function listing(): array
    {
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
                'image' => $blog->image ?? 'https://placehold.co/800x600/111111/7C3AED?text=Opticore',
            ];
        })->values()->toArray();
    }

    /**
     * Display the blog listing page.
     */
    public function index(): Response
    {
        $dbBlogs = Cache::remember('blog.index', now()->addMinutes(60), self::listing(...));

        return Inertia::render('Blogs/Index', [
            'dbBlogs' => $dbBlogs,
            'categories' => array_values(array_column(Category::configShape(), 'label')),
            'meta' => [
                'title' => 'Blog - Opticore Solutions Limited',
                'description' => 'Read the latest insights on design, tech, and marketing from the Opticore team.',
            ],
        ]);
    }

    /**
     * Display a single blog post.
     */
    public function show(string $slug): Response
    {
        $formattedBlog = Cache::remember("blog.show.{$slug}", now()->addMinutes(60), function () use ($slug) {
            $blog = Blog::where('slug', $slug)->firstOrFail();

            // Any save after creation counts as an edit (shown as "Updated").
            $wasEdited = $blog->updated_at !== null && $blog->updated_at->gt($blog->created_at);

            return [
                'id' => (string) $blog->id,
                'title' => $blog->title,
                'slug' => $blog->slug,
                'excerpt' => $blog->excerpt,
                'metaDescription' => $blog->meta_description,
                'content' => $blog->content,
                'category' => $blog->category,
                'author' => $blog->author ?? 'Opticore Team',
                'readTime' => $blog->read_time ?? '5 min read',
                'publishedAt' => $blog->created_at->format('M j, Y'),
                'updatedAt' => $wasEdited ? $blog->updated_at->format('M j, Y') : null,
                'publishedIso' => $blog->created_at->toIso8601String(),
                'modifiedIso' => ($blog->updated_at ?? $blog->created_at)->toIso8601String(),
                'hasOwnImage' => $blog->image !== null,
                'image' => $blog->image ?? 'https://placehold.co/800x600/111111/7C3AED?text=Opticore',
                'imageAlt' => $blog->image_alt,
            ];
        });

        return Inertia::render('Blogs/Show', [
            'slug' => $slug,
            'dbBlog' => $formattedBlog,
            'meta' => [
                'title' => $formattedBlog['title'].' - Opticore Solutions Limited',
                'description' => ($formattedBlog['metaDescription'] ?? null)
                    ?: Str::limit(strip_tags($formattedBlog['content']), 150),
            ],
        ])->withViewData([
            'articleSchema' => $this->articleSchema($formattedBlog),
        ]);
    }

    /**
     * Article structured data (schema.org) describing the visible post, for
     * search engines. Rendered server-side into the page head by
     * app.blade.php; SecurityHeaders hashes it like every other inline
     * script, so the CSP stays strict. JSON_HEX_TAG keeps a "</script>"
     * typed into a title or author from ending the tag early.
     *
     * @param  array<string, mixed>  $post
     */
    private function articleSchema(array $post): string
    {
        $schema = [
            '@context' => 'https://schema.org',
            '@type' => 'Article',
            'headline' => $post['title'],
            'description' => ($post['metaDescription'] ?? null) ?: ($post['excerpt'] ?? null),
            'author' => ['@type' => 'Person', 'name' => $post['author']],
            'publisher' => ['@id' => url('/').'#organization'],
            'datePublished' => $post['publishedIso'] ?? null,
            'dateModified' => $post['modifiedIso'] ?? ($post['publishedIso'] ?? null),
            'mainEntityOfPage' => route('blogShow', $post['slug']),
        ];

        if ($post['hasOwnImage'] ?? false) {
            $schema['image'] = url($post['image']);
        }

        return (string) json_encode(
            array_filter($schema, fn ($value) => $value !== null && $value !== ''),
            JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP,
        );
    }
}
