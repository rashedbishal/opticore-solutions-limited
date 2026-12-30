<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\Cache;

class Portfolio extends Model
{
    use Auditable, HasFactory;

    protected $fillable = [
        'title',
        'category',
        'sub_category_id',
        'media_path',
        'media_type',
        'youtube_video_id',
        'alt',
        'status',
        'error',
        'source_path',
    ];

    /** Only finished items: one still being converted, or that failed, is not shown to visitors. */
    public function scopeReady(Builder $query): Builder
    {
        return $query->where('status', 'ready');
    }

    protected static function booted(): void
    {
        static::saved(fn () => self::forgetDashboardCountCache());
        static::deleted(fn () => self::forgetDashboardCountCache());
    }

    /**
     * Get the sub-category this portfolio belongs to.
     */
    public function subCategory(): BelongsTo
    {
        return $this->belongsTo(PortfolioSubCategory::class, 'sub_category_id');
    }

    public static function dashboardCountCacheKey(): string
    {
        return 'admin.dashboard.portfolios.count';
    }

    public static function forgetDashboardCountCache(): void
    {
        Cache::forget(self::dashboardCountCacheKey());
    }
}
