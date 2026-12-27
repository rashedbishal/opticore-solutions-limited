<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Cache;

class Testimonial extends Model
{
    use Auditable;

    protected $fillable = [
        'name',
        'company',
        'role',
        'description',
        'sort_order',
        'is_active',
    ];

    protected $casts = [
        'sort_order' => 'integer',
        'is_active' => 'boolean',
    ];

    /** The cache key of the cards shown on the new home. */
    public const NEW_HOME_CACHE_KEY = 'new-home.testimonials';

    /**
     * The "Clients Success" cards of the new home (active testimonials, in the CMS order), cached; the admin controller forgets
     * the key on every write.
     *
     * @return list<array{company: string, description: string, name: string, role: string}>
     */
    public static function forNewHome(): array
    {
        return Cache::remember(self::NEW_HOME_CACHE_KEY, now()->addMinutes(60), fn () => self::query()
            ->where('is_active', true)
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get()
            ->map(fn (self $t) => [
                'company' => $t->company,
                'description' => $t->description,
                'name' => $t->name,
                'role' => $t->role,
            ])
            ->all());
    }
}
