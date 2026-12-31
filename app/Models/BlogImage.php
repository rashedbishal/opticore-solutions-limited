<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** A picture inside a blog post's content (see App\Support\Blog\BlogContent). */
class BlogImage extends Model
{
    protected $fillable = ['blog_id', 'path', 'uploaded_by'];
}
