<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use App\Support\Pages\PageDefaults;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Cache;

/**
 * The words and pictures of one editable website page (about, privacy or terms). A page that was never saved shows
 * {@see PageDefaults}. Read it through {@see self::contentFor()}, which is cached; every save forgets the cache.
 *
 * @property string $key
 * @property array<string, mixed> $content
 */
class PageContent extends Model
{
    use Auditable;

    protected $fillable = ['key', 'content'];

    protected function casts(): array
    {
        return ['content' => 'array'];
    }

    /**
     * @return array<string, mixed>
     */
    public static function contentFor(string $key): array
    {
        return Cache::rememberForever("page-content.{$key}", fn (): array => self::query()->where('key', $key)->value('content') ?? PageDefaults::for($key));
    }

    public static function forgetCache(string $key): void
    {
        Cache::forget("page-content.{$key}");
    }
}
