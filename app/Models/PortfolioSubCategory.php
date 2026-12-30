<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class PortfolioSubCategory extends Model
{
    use Auditable, HasFactory;

    protected $fillable = [
        'category_slug',
        'name',
        'slug',
        'description',
        'meta_title',
        'meta_description',
        'og_title',
        'og_description',
        'image',
        'image_status',
        'image_error',
        'image_source',
        'sort_order',
        'plans',
        'faqs',
        'description_points',
    ];

    /**
     * The services of this sub category (Basic, Advanced, Premium, Custom, or any others), in their order.
     *
     * @return HasMany<Service, $this>
     */
    public function services(): HasMany
    {
        return $this->hasMany(Service::class, 'sub_category_id')->orderBy('sort_order')->orderBy('name');
    }

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'sort_order' => 'integer',
            'plans' => 'array',
            'faqs' => 'array',
            'description_points' => 'array',
        ];
    }

    /**
     * Get all portfolios belonging to this sub-category (its gallery items).
     *
     * @return HasMany<Portfolio, $this>
     */
    public function portfolios(): HasMany
    {
        return $this->hasMany(Portfolio::class, 'sub_category_id');
    }

    /**
     * Route model binding via slug.
     */
    public function getRouteKeyName(): string
    {
        return 'slug';
    }
}
