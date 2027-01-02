<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Storage;

/**
 * A picture the admin picked in a CMS form: a sub category's thumbnail, a blog's cover or a brand's logo. Content optimization starts at once (ConvertPortfolioMedia);
 * saving the form attaches the finished file to the record and deletes this row. One that is never attached is
 * removed with its files after an hour (see prune()).
 *
 * @property int $id
 * @property string $kind thumbnail (sub category)|blog|brand (the ConvertPortfolioMedia target), or about_md|about_team (About page pictures)
 * @property string $status processing|ready|failed
 * @property string|null $error
 * @property string|null $source_path
 * @property string|null $path
 */
class StagedThumbnail extends Model
{
    protected $fillable = ['kind', 'status', 'error', 'source_path', 'path'];

    public function url(): ?string
    {
        return $this->path ? Storage::disk(config('portfolio-media.disk'))->url($this->path) : null;
    }

    public function deleteFiles(): void
    {
        if ($this->source_path) {
            Storage::disk('local')->delete($this->source_path);
        }

        if ($this->path) {
            Storage::disk(config('portfolio-media.disk'))->delete($this->path);
        }
    }

    /** Removes what nobody attached: finished or failed ones after an hour, any one after a day. */
    public static function prune(): void
    {
        self::query()
            ->where(fn ($q) => $q->where('created_at', '<', now()->subHour())->where('status', '!=', 'processing')
                ->orWhere('created_at', '<', now()->subDay()))
            ->get()
            ->each(function (self $staged) {
                $staged->deleteFiles();
                $staged->delete();
            });
    }
}
