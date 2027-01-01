<?php

use App\Models\Blog;

test('the warmed blog list keeps the cover picture of every post', function () {
    Blog::create([
        'title' => 'Warmed post',
        'slug' => 'warmed-post',
        'content' => 'Text',
        'category' => 'News',
        'image' => '/storage/blogs/cover.webp',
    ]);

    $this->artisan('cache:warm')->assertSuccessful();

    $this->get('/blogs')->assertInertia(fn ($page) => $page->where('dbBlogs.0.image', '/storage/blogs/cover.webp'));
});
