<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Cache;

class Blog extends Model
{
    use Auditable, HasFactory;

    protected $fillable = [
        'title',
        'slug',
        'category',
        'excerpt',
        'meta_description',
        'content',
        'image',
        'image_status',
        'image_error',
        'image_source',
        'image_alt',
        'author',
        'read_time',
    ];

    protected static function booted(): void
    {
        static::saved(fn () => self::forgetDashboardCountCache());
        static::deleted(fn () => self::forgetDashboardCountCache());
    }

    public static function dashboardCountCacheKey(): string
    {
        return 'admin.dashboard.blogs.count';
    }

    public static function forgetDashboardCountCache(): void
    {
        Cache::forget(self::dashboardCountCacheKey());
    }
}
