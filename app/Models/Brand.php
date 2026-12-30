<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Cache;

class Brand extends Model
{
    use Auditable, HasFactory;

    protected $fillable = ['name', 'logo_path', 'logo_status', 'logo_error', 'logo_source'];

    public const NEW_HOME_CACHE_KEY = 'new-home.brands';

    /**
     * The logos for the new home's brand strip: every brand that has a logo, newest first. Cleared by
     * Admin/BrandController on every write.
     *
     * @return array<int, array{name: string, logo: string}>
     */
    public static function forNewHome(): array
    {
        return Cache::remember(self::NEW_HOME_CACHE_KEY, now()->addMinutes(60), fn (): array => static::query()
            ->whereNotNull('logo_path')
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->get(['name', 'logo_path'])
            ->map(fn (self $brand): array => ['name' => $brand->name, 'logo' => $brand->logo_path])
            ->all());
    }
}
