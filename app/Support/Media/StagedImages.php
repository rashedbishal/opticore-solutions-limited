<?php

namespace App\Support\Media;

use App\Jobs\ConvertPortfolioMedia;
use App\Models\StagedThumbnail;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;

/**
 * Content optimization for a picture picked in a CMS form: it is kept and converted at once (so the admin sees
 * Processing / Ready without pressing Save); saving the form attaches the finished file to the record.
 * `$kind` is the ConvertPortfolioMedia target (thumbnail, blog or brand).
 */
class StagedImages
{
    /** Keeps the upload, queues its conversion and answers with where it stands. */
    public static function stage(Request $request, string $kind, string $message, bool $allowSvg = false): JsonResponse
    {
        $request->validate(['file' => ['required', 'file']]);

        if (PortfolioMediaConverter::kindOf($request->file('file'), 'file', allowSvg: $allowSvg) !== PortfolioMediaConverter::IMAGE) {
            throw ValidationException::withMessages(['file' => $message]);
        }

        $source = PortfolioMediaConverter::keepUpload($request->file('file'));
        $staged = StagedThumbnail::create(['kind' => $kind, 'status' => 'processing', 'source_path' => $source]);

        ConvertPortfolioMedia::dispatch(ConvertPortfolioMedia::STAGED, $staged->id, $source);

        // (pictures nobody attached go now and then)
        StagedThumbnail::prune();

        return self::state($staged);
    }

    public static function state(StagedThumbnail $staged): JsonResponse
    {
        return response()->json(['id' => $staged->id, 'status' => $staged->status, 'url' => $staged->url(), 'error' => $staged->error]);
    }

    /** The finished picture the form sends; one still converting (or failed) keeps the form from saving. */
    public static function ready(mixed $id, string $kind, string $field): ?StagedThumbnail
    {
        if (! $id) {
            return null;
        }

        $staged = StagedThumbnail::query()->where('kind', $kind)->find($id);

        if (! $staged || $staged->status !== 'ready' || ! $staged->path) {
            throw ValidationException::withMessages([$field => 'The picture is not ready yet. Wait until it shows Ready, then save.']);
        }

        return $staged;
    }

    /**
     * Puts the finished picture on the record and clears what was waiting; the old picture and any upload still waiting
     * go once the save commits.
     *
     * @param  array{path: string, status: string, error: string, source: string, prefix: string}  $columns
     */
    public static function attach(Model $record, StagedThumbnail $staged, array $columns): void
    {
        $old = $record->{$columns['path']};
        $waiting = $record->{$columns['source']};

        $record->update([
            $columns['path'] => $columns['prefix'].$staged->path,
            $columns['status'] => null,
            $columns['error'] => null,
            $columns['source'] => null,
        ]);
        $staged->delete();

        DB::afterCommit(function () use ($old, $waiting) {
            if ($old) {
                Storage::disk(config('portfolio-media.disk'))->delete(preg_replace('#^.*/storage/#', '', $old));
            }

            if ($waiting) {
                Storage::disk('local')->delete($waiting);
            }
        });
    }
}
