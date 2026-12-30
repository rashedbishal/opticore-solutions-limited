<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use App\Support\Catalogue\FormSchema;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Facades\DB;

/**
 * An orderable service: a sub-service of a Category with its own order form.
 *
 * @property string $id
 * @property int $category_id
 * @property string $name
 * @property string $slug
 * @property bool $is_active
 * @property-read int|null $fields_count Set by withCount('fields').
 * @property-read int|null $published_version Set by withMax('formVersions as published_version', 'version').
 */
class Service extends Model
{
    use Auditable, HasUlids, SoftDeletes;

    protected $fillable = ['category_id', 'sub_category_id', 'name', 'slug', 'description', 'is_active', 'sort_order', 'price', 'delivery', 'features', 'is_custom'];

    protected function casts(): array
    {
        return ['is_active' => 'boolean', 'sort_order' => 'integer', 'features' => 'array', 'is_custom' => 'boolean'];
    }

    /**
     * @return BelongsTo<Category, $this>
     */
    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }

    /**
     * The sub category this service belongs to (Basic, Advanced, Premium, Custom, or any others of its sub category).
     *
     * @return BelongsTo<PortfolioSubCategory, $this>
     */
    public function subCategory(): BelongsTo
    {
        return $this->belongsTo(PortfolioSubCategory::class, 'sub_category_id');
    }

    /**
     * The editable draft of the order form.
     *
     * @return HasMany<ServiceField, $this>
     */
    public function fields(): HasMany
    {
        return $this->hasMany(ServiceField::class)->orderBy('position');
    }

    /** @return HasMany<OrderRequest, $this> */
    public function orderRequests(): HasMany
    {
        return $this->hasMany(OrderRequest::class);
    }

    /**
     * @return HasMany<ServiceFormVersion, $this>
     */
    public function formVersions(): HasMany
    {
        return $this->hasMany(ServiceFormVersion::class)->orderByDesc('version');
    }

    public function latestFormVersion(): ?ServiceFormVersion
    {
        return $this->formVersions()->first();
    }

    /**
     * Freeze the current draft fields into the next numbered form version.
     * Orders keep the version they were started with (Tier 0 CAT-06).
     *
     * @throws \InvalidArgumentException when the draft is not a valid form
     */
    public function publishForm(?Admin $publisher = null): ServiceFormVersion
    {
        $schema = FormSchema::fromFields($this->fields()->get());

        return DB::transaction(function () use ($schema, $publisher) {
            // Lock this service row so two publishes cannot take the same number.
            static::query()->whereKey($this->getKey())->lockForUpdate()->first();
            $next = (int) $this->formVersions()->max('version') + 1;

            return $this->formVersions()->create([
                'version' => $next,
                'schema' => $schema->toArray(),
                'published_by_name' => $publisher?->name,
                'published_at' => now(),
            ]);
        });
    }
}
