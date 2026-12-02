<?php

use App\Models\Admin;
use App\Models\Blog;
use Inertia\Testing\AssertableInertia as Assert;

/** @return array<string, string> */
function blogPayload(array $overrides = []): array
{
    return array_merge([
        'title' => 'Digital Marketing in Bangladesh: A Complete Business Guide',
        'category' => 'Digital Marketing',
        'content' => '<h2>Introduction</h2><p>Body.</p>',
        'excerpt' => 'The visible intro paragraph.',
        'meta_description' => 'Discover how digital marketing helps businesses in Bangladesh grow online.',
        'author' => 'Jane Writer',
    ], $overrides);
}

/** Extracts the Article JSON-LD block from a rendered page, if present. */
function articleSchemaFrom(string $html): ?array
{
    preg_match_all('/<script type="application\/ld\+json">(.*?)<\/script>/s', $html, $matches);

    foreach ($matches[1] as $json) {
        $data = json_decode(trim($json), true);

        if (($data['@type'] ?? null) === 'Article') {
            return $data;
        }
    }

    return null;
}

// --- Admin: required and optional fields ---

it('requires a meta description and an author when creating or updating a post', function (string $method) {
    $admin = Admin::factory()->create();
    $blog = Blog::factory()->create();
    $url = $method === 'post' ? route('admin.blogs.store') : route('admin.blogs.update', $blog);

    $this->actingAs($admin, 'admin')
        ->{$method}($url, blogPayload(['meta_description' => '', 'author' => '']))
        ->assertInvalid(['meta_description', 'author']);
})->with(['post', 'put']);

it('limits the meta description and image alt text to 255 characters', function () {
    $this->actingAs(Admin::factory()->create(), 'admin')
        ->post(route('admin.blogs.store'), blogPayload([
            'meta_description' => str_repeat('a', 256),
            'image_alt' => str_repeat('b', 256),
        ]))
        ->assertInvalid(['meta_description', 'image_alt']);
});

it('stores the meta description and image alt text', function () {
    $this->actingAs(Admin::factory()->create(), 'admin')
        ->post(route('admin.blogs.store'), blogPayload(['image_alt' => 'Team reviewing campaign analytics']))
        ->assertRedirect(route('admin.blogs.index'));

    $this->assertDatabaseHas('blogs', [
        'title' => 'Digital Marketing in Bangladesh: A Complete Business Guide',
        'meta_description' => 'Discover how digital marketing helps businesses in Bangladesh grow online.',
        'image_alt' => 'Team reviewing campaign analytics',
        'author' => 'Jane Writer',
    ]);
});

it('keeps the image alt text optional', function () {
    $this->actingAs(Admin::factory()->create(), 'admin')
        ->post(route('admin.blogs.store'), blogPayload())
        ->assertValid(['image_alt']);
});

it('passes the new fields to the admin edit page', function () {
    $blog = Blog::factory()->create(['meta_description' => 'Search text', 'image_alt' => 'Alt text']);

    $this->actingAs(Admin::factory()->create(), 'admin')
        ->get(route('admin.blogs.edit', $blog))
        ->assertInertia(fn (Assert $page) => $page
            ->where('blog.meta_description', 'Search text')
            ->where('blog.image_alt', 'Alt text'));
});

// --- Public article page ---

it('sends the meta description and image alt text to the article page, separate from the excerpt', function () {
    $blog = Blog::factory()->create([
        'excerpt' => 'Visible intro.',
        'meta_description' => 'Search-only description.',
        'image_alt' => 'Designer sketching a logo',
    ]);

    $this->get(route('blogShow', $blog->slug))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('Blogs/Show')
            ->where('dbBlog.excerpt', 'Visible intro.')
            ->where('dbBlog.metaDescription', 'Search-only description.')
            ->where('dbBlog.imageAlt', 'Designer sketching a logo'));
});

it('shows no updated date for a post that was never edited', function () {
    $blog = Blog::factory()->create();

    $this->get(route('blogShow', $blog->slug))
        ->assertInertia(fn (Assert $page) => $page->where('dbBlog.updatedAt', null));
});

it('shows an updated date after any edit', function () {
    $this->travelTo('2026-12-01 10:00:00');
    $blog = Blog::factory()->create();

    $this->travelTo('2026-12-01 10:05:00');
    $blog->update(['excerpt' => 'Typo fixed.']);

    $this->get(route('blogShow', $blog->slug))
        ->assertInertia(fn (Assert $page) => $page
            ->where('dbBlog.publishedAt', 'Dec 1, 2026')
            ->where('dbBlog.updatedAt', 'Dec 1, 2026'));
});

it('adds Article structured data that matches the visible post', function () {
    $this->travelTo('2026-12-01 10:00:00');
    $blog = Blog::factory()->create([
        'title' => 'Graphic Design and Branding in Bangladesh: A Business Guide',
        'meta_description' => 'How branding builds trust.',
        'author' => 'Jane Writer',
        'image' => '/storage/blogs/cover.webp',
    ]);
    $this->travelTo('2026-12-03 09:00:00');
    $blog->update(['excerpt' => 'Updated intro.']);

    $schema = articleSchemaFrom($this->get(route('blogShow', $blog->slug))->getContent());

    expect($schema)->not->toBeNull()
        ->and($schema['@context'])->toBe('https://schema.org')
        ->and($schema['headline'])->toBe('Graphic Design and Branding in Bangladesh: A Business Guide')
        ->and($schema['description'])->toBe('How branding builds trust.')
        ->and($schema['author'])->toBe(['@type' => 'Person', 'name' => 'Jane Writer'])
        ->and($schema['publisher'])->toBe(['@id' => url('/').'#organization'])
        ->and($schema['image'])->toBe(url('/storage/blogs/cover.webp'))
        ->and($schema['mainEntityOfPage'])->toBe(route('blogShow', $blog->slug))
        ->and($schema['datePublished'])->toStartWith('2026-12-01')
        ->and($schema['dateModified'])->toStartWith('2026-12-03');
});

it('leaves the placeholder image out of the structured data', function () {
    $blog = Blog::factory()->create(['image' => null]);

    $schema = articleSchemaFrom($this->get(route('blogShow', $blog->slug))->getContent());

    expect($schema)->not->toHaveKey('image');
});

it('cannot break out of the structured data script through a title or author', function () {
    $blog = Blog::factory()->create([
        'title' => 'Evil </script><script>alert(1)</script>',
        'author' => '</script>',
    ]);

    $html = $this->get(route('blogShow', $blog->slug))->getContent();

    // The raw JSON inside the Article script must contain no '<' at all
    // (JSON_HEX_TAG), so nothing typed into a post can close the tag.
    preg_match('/<script type="application\/ld\+json">(\{"@context":"https:\/\/schema\.org","@type":"Article".*?)<\/script>/s', $html, $raw);

    expect($raw[1] ?? null)->not->toBeNull()
        ->and($raw[1])->not->toContain('<')
        ->and(articleSchemaFrom($html)['headline'])->toBe('Evil </script><script>alert(1)</script>')
        ->and(articleSchemaFrom($html)['author']['name'])->toBe('</script>');
});

it('only adds Article structured data on blog post pages', function () {
    $html = $this->get(route('blogs'))->getContent();

    expect(articleSchemaFrom($html))->toBeNull();
});

it('is allowed by the production Content Security Policy', function () {
    $blog = Blog::factory()->create();

    app()->instance('env', 'production');

    try {
        $response = $this->get(route('blogShow', $blog->slug));
    } finally {
        app()->instance('env', 'testing');
    }

    preg_match('/<script type="application\/ld\+json">(\{"@context":"https:\/\/schema\.org","@type":"Article".*?)<\/script>/s', $response->getContent(), $raw);
    $hash = "'sha256-".base64_encode(hash('sha256', $raw[1], true))."'";

    expect($response->headers->get('Content-Security-Policy'))->toContain($hash);
});
