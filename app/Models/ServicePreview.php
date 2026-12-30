<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

/**
 * A picture or short clip uploaded for the preview beside a choice of a service's order form (CMS: Website > Services).
 * Content optimization: the upload waits on the private disk while ConvertPortfolioMedia converts it; the finished file
 * is on the public disk. The address of a finished one is saved in the choice (`preview_url`), so a file is only kept
 * while a draft form or a service's latest published form still uses it (see prune()).
 *
 * @property int $id
 * @property string $kind image|video
 * @property string $status processing|ready|failed
 * @property string|null $error
 * @property string|null $source_path
 * @property string|null $path
 */
class ServicePreview extends Model
{
    use Auditable;

    protected $fillable = ['kind', 'status', 'error', 'source_path', 'path'];

    /** The address saved in a choice (the same shape the old upload gave). */
    public function url(): ?string
    {
        return $this->path ? Storage::disk(config('portfolio-media.disk'))->url($this->path) : null;
    }

    /** Takes the row's files off the disk. */
    public function deleteFiles(): void
    {
        if ($this->source_path) {
            Storage::disk('local')->delete($this->source_path);
        }

        if ($this->path) {
            Storage::disk(config('portfolio-media.disk'))->delete($this->path);
        }
    }

    /**
     * Deletes the previews nothing uses any more: not in a service's draft form, nor in its latest published form,
     * and at least an hour old (so one just uploaded, not yet saved, is safe). A failed one nobody saved goes too.
     * Previews of a deleted service stay while it can be restored (its fields stay).
     */
    public static function prune(): void
    {
        $candidates = self::query()->where('created_at', '<', now()->subHour())->where('status', '!=', 'processing')->get();

        if ($candidates->isEmpty()) {
            return;
        }

        $latest = DB::table('service_form_versions')
            ->select('service_id', DB::raw('max(version) as v'))->groupBy('service_id');
        $used = DB::table('service_fields')->whereNotNull('options')->pluck('options')->implode(' ')
            .' '.DB::table('service_form_versions as a')
                ->joinSub($latest, 'l', fn ($join) => $join->on('a.service_id', '=', 'l.service_id')->on('a.version', '=', 'l.v'))
                ->pluck('a.schema')->implode(' ');
        // (JSON writes "/" as "\/")
        $used = str_replace('\\/', '/', $used);

        foreach ($candidates as $preview) {
            if ($preview->path === null || ! str_contains($used, $preview->path)) {
                $preview->deleteFiles();
                $preview->delete();
            }
        }
    }
}
