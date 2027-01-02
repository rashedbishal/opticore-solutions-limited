<?php

namespace App\Jobs;

use App\Models\Blog;
use App\Models\Brand;
use App\Models\PageContent;
use App\Models\Portfolio;
use App\Models\PortfolioSubCategory;
use App\Models\ServicePreview;
use App\Models\StagedThumbnail;
use App\Support\Media\PortfolioMediaConverter;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Throwable;

/**
 * Content optimization for the Website section of the CMS: converts one upload in the background, whatever its format:
 * a sub category's thumbnail or gallery file, a blog's cover image, a brand's logo, or a preview of a service's order
 * form. Pictures become WebP, videos WebM. It runs once: if it fails, the CMS shows why, and the admin uploads another
 * file. The queue worker stops a job at 60 seconds, so this stays under that. The job carries the upload's path, so a
 * job for an upload that was replaced or removed while it waited does nothing, and a file finished for something that
 * was removed meanwhile is thrown away: nothing is left on the disk.
 */
class ConvertPortfolioMedia implements ShouldQueue
{
    use Queueable;

    public const THUMBNAIL = 'thumbnail';

    public const GALLERY = 'gallery';

    public const BLOG = 'blog';

    public const BRAND = 'brand';

    public const PREVIEW = 'preview';

    /** A picture picked in a form (thumbnail, blog cover, brand logo), before the form is saved (StagedThumbnail). */
    public const STAGED = 'staged';

    /** A picture on the About Us page: the id is the page's row in page_contents; the job finds the picture by its upload. */
    public const ABOUT = 'about';

    /**
     * The one-picture fields: the model, its columns, the folder and size of the finished picture, and how its path is
     * written in the column ('' for a plain path, '/storage/' for an address).
     *
     * @var array<string, array{model: class-string, path: string, status: string, error: string, source: string, dir: string, edge: string, prefix: string}>
     */
    private const FIELDS = [
        self::THUMBNAIL => ['model' => PortfolioSubCategory::class, 'path' => 'image', 'status' => 'image_status', 'error' => 'image_error', 'source' => 'image_source', 'dir' => 'sub-categories', 'edge' => 'thumbnail_edge', 'prefix' => ''],
        self::BLOG => ['model' => Blog::class, 'path' => 'image', 'status' => 'image_status', 'error' => 'image_error', 'source' => 'image_source', 'dir' => 'blogs', 'edge' => 'blog_edge', 'prefix' => '/storage/'],
        self::BRAND => ['model' => Brand::class, 'path' => 'logo_path', 'status' => 'logo_status', 'error' => 'logo_error', 'source' => 'logo_source', 'dir' => 'brands', 'edge' => 'brand_edge', 'prefix' => '/storage/'],
    ];

    public int $tries = 1;

    public int $timeout = 58;

    public function __construct(public string $target, public int $id, public string $source)
    {
        $this->onQueue('low');
    }

    public function handle(PortfolioMediaConverter $converter): void
    {
        try {
            match ($this->target) {
                self::GALLERY => $this->gallery($converter),
                self::PREVIEW => $this->preview($converter),
                self::STAGED => $this->staged($converter),
                self::ABOUT => $this->about($converter),
                default => $this->field($converter),
            };
        } catch (Throwable $e) {
            $this->markFailed($e->getMessage());
        }
    }

    /** Called when the worker had to stop the job (it ran longer than the queue allows). */
    public function failed(Throwable $e): void
    {
        $this->markFailed('The conversion took too long. Upload a shorter or smaller file.');
    }

    private function field(PortfolioMediaConverter $converter): void
    {
        $f = self::FIELDS[$this->target];
        $record = $f['model']::find($this->id);

        // (removed, or replaced by a newer upload, while it waited)
        if (! $record || $record->{$f['status']} !== 'processing' || $record->{$f['source']} !== $this->source) {
            return;
        }

        $made = $converter->image($this->source, $f['dir'], (int) config('portfolio-media.'.$f['edge']));

        // (removed or replaced while it was converting: the finished file belongs to nobody)
        $record = $f['model']::find($this->id);

        if (! $record || $record->{$f['status']} !== 'processing' || $record->{$f['source']} !== $this->source) {
            Storage::disk(config('portfolio-media.disk'))->delete($made['path']);

            return;
        }

        $old = $record->{$f['path']};

        $record->update([$f['path'] => $f['prefix'].$made['path'], $f['status'] => null, $f['error'] => null, $f['source'] => null]);

        if ($old) {
            Storage::disk(config('portfolio-media.disk'))->delete(preg_replace('#^.*/storage/#', '', $old));
        }

        Storage::disk('local')->delete($this->source);
        $this->forget($record);
    }

    private function gallery(PortfolioMediaConverter $converter): void
    {
        $work = Portfolio::find($this->id);

        if (! $work || $work->status !== 'processing' || $work->source_path !== $this->source) {
            return;
        }

        $made = $work->media_type === 'video'
            ? $converter->video($this->source)
            : $converter->image($this->source, 'portfolios', (int) config('portfolio-media.gallery_edge'));

        // (removed while it was converting: the finished file belongs to nobody)
        $work = Portfolio::find($this->id);

        if (! $work || $work->status !== 'processing' || $work->source_path !== $this->source) {
            Storage::disk(config('portfolio-media.disk'))->delete($made['path']);

            return;
        }

        $work->update(['media_path' => $made['path'], 'status' => 'ready', 'error' => null, 'source_path' => null]);

        Storage::disk('local')->delete($this->source);
        $this->forget($work);
    }

    private function staged(PortfolioMediaConverter $converter): void
    {
        $staged = StagedThumbnail::find($this->id);

        if (! $staged || $staged->status !== 'processing' || $staged->source_path !== $this->source) {
            return;
        }

        $f = self::FIELDS[$staged->kind] ?? match ($staged->kind) {
            'about_md' => ['dir' => 'pages/about', 'edge' => 'about_md_edge'],
            'about_team' => ['dir' => 'pages/team', 'edge' => 'about_team_edge'],
            default => self::FIELDS[self::THUMBNAIL],
        };
        $made = $converter->image($this->source, $f['dir'], (int) config('portfolio-media.'.$f['edge']));

        $staged = StagedThumbnail::find($this->id);

        if (! $staged || $staged->status !== 'processing' || $staged->source_path !== $this->source) {
            Storage::disk(config('portfolio-media.disk'))->delete($made['path']);

            return;
        }

        $staged->update(['path' => $made['path'], 'status' => 'ready', 'error' => null, 'source_path' => null]);

        Storage::disk('local')->delete($this->source);
    }

    private function preview(PortfolioMediaConverter $converter): void
    {
        $preview = ServicePreview::find($this->id);

        if (! $preview || $preview->status !== 'processing' || $preview->source_path !== $this->source) {
            return;
        }

        $directory = (string) config('portfolio-media.preview_directory');
        // (a clip beside a choice is silent and short, like the home videos)
        $made = $preview->kind === 'video'
            ? $converter->video($this->source, $directory, (int) config('portfolio-media.preview_video_edge'), (int) config('portfolio-media.preview_video_seconds'), audio: false)
            : $converter->image($this->source, $directory, (int) config('portfolio-media.preview_edge'));

        $preview = ServicePreview::find($this->id);

        if (! $preview || $preview->status !== 'processing' || $preview->source_path !== $this->source) {
            Storage::disk(config('portfolio-media.disk'))->delete($made['path']);

            return;
        }

        $preview->update(['path' => $made['path'], 'status' => 'ready', 'error' => null, 'source_path' => null]);

        Storage::disk('local')->delete($this->source);
    }

    /**
     * Where this upload waits in the About Us content: the Managing Director's picture or one team member's photo.
     * Looked for by the upload itself, never by position, because the team can be reordered while it converts.
     *
     * @param  array<string, mixed>  $content
     * @return array{0: 'md'|'team', 1: int|null}|null
     */
    private function aboutSlot(array $content): ?array
    {
        if (($content['md']['image_status'] ?? null) === 'processing' && ($content['md']['image_source'] ?? null) === $this->source) {
            return ['md', null];
        }

        foreach ($content['team'] ?? [] as $index => $member) {
            if (($member['photo_status'] ?? null) === 'processing' && ($member['photo_source'] ?? null) === $this->source) {
                return ['team', $index];
            }
        }

        return null;
    }

    private function about(PortfolioMediaConverter $converter): void
    {
        $row = PageContent::query()->find($this->id);
        $slot = $row === null ? null : $this->aboutSlot($row->content);

        // (removed, or replaced by a newer upload, while it waited)
        if ($slot === null) {
            return;
        }

        $made = $converter->image($this->source, $slot[0] === 'md' ? 'pages/about' : 'pages/team', (int) config($slot[0] === 'md' ? 'portfolio-media.about_md_edge' : 'portfolio-media.about_team_edge'));

        // The row is locked while the picture is put in, and its time of change is left alone: a CMS screen that is
        // open must not be told "someone else changed this" because a picture finished.
        $result = DB::transaction(function () use ($made): ?array {
            $row = PageContent::query()->whereKey($this->id)->lockForUpdate()->first();
            $content = $row?->content;
            $slot = $content === null ? null : $this->aboutSlot($content);

            if ($row === null || $slot === null) {
                return null;
            }

            [$kind, $index] = $slot;

            if ($kind === 'md') {
                $old = $content['md']['image'] ?? null;
                $content['md']['image'] = $made['path'];
                unset($content['md']['image_status'], $content['md']['image_error'], $content['md']['image_source']);
            } else {
                $old = $content['team'][$index]['photo'] ?? null;
                $content['team'][$index]['photo'] = $made['path'];
                unset($content['team'][$index]['photo_status'], $content['team'][$index]['photo_error'], $content['team'][$index]['photo_source']);
            }

            $row->timestamps = false;
            $row->content = $content;
            $row->save();

            return ['old' => $old];
        });

        // (removed or replaced while it was converting: the finished file belongs to nobody)
        if ($result === null) {
            Storage::disk(config('portfolio-media.disk'))->delete($made['path']);

            return;
        }

        if (is_string($result['old']) && str_starts_with($result['old'], 'pages/')) {
            Storage::disk(config('portfolio-media.disk'))->delete($result['old']);
        }

        Storage::disk('local')->delete($this->source);
        PageContent::forgetCache('about');
    }

    private function markFailed(string $reason): void
    {
        $reason = mb_substr($reason, 0, 500);

        if ($this->target === self::ABOUT) {
            DB::transaction(function () use ($reason): void {
                $row = PageContent::query()->whereKey($this->id)->lockForUpdate()->first();
                $content = $row?->content;
                $slot = $content === null ? null : $this->aboutSlot($content);

                if ($row === null || $slot === null) {
                    return;
                }

                [$kind, $index] = $slot;

                // (the old picture stays: a failed new one never takes it away)
                if ($kind === 'md') {
                    $content['md']['image_status'] = 'failed';
                    $content['md']['image_error'] = $reason;
                    unset($content['md']['image_source']);
                } else {
                    $content['team'][$index]['photo_status'] = 'failed';
                    $content['team'][$index]['photo_error'] = $reason;
                    unset($content['team'][$index]['photo_source']);
                }

                $row->timestamps = false;
                $row->content = $content;
                $row->save();
            });
        } elseif ($this->target === self::GALLERY) {
            $work = Portfolio::find($this->id);

            if ($work && $work->status === 'processing' && $work->source_path === $this->source) {
                $work->update(['status' => 'failed', 'error' => $reason, 'source_path' => null]);
            }
        } elseif ($this->target === self::STAGED) {
            $staged = StagedThumbnail::find($this->id);

            if ($staged && $staged->status === 'processing' && $staged->source_path === $this->source) {
                $staged->update(['status' => 'failed', 'error' => $reason, 'source_path' => null]);
            }
        } elseif ($this->target === self::PREVIEW) {
            $preview = ServicePreview::find($this->id);

            if ($preview && $preview->status === 'processing' && $preview->source_path === $this->source) {
                $preview->update(['status' => 'failed', 'error' => $reason, 'source_path' => null]);
            }
        } else {
            $f = self::FIELDS[$this->target];
            $record = $f['model']::find($this->id);

            // (the old picture stays: a failed new one never takes it away)
            if ($record && $record->{$f['status']} === 'processing' && $record->{$f['source']} === $this->source) {
                $record->update([$f['status'] => 'failed', $f['error'] => $reason, $f['source'] => null]);
            }
        }

        Storage::disk('local')->delete($this->source);
    }

    /** The public pages cache what they show; a finished file changes it. */
    private function forget(object $record): void
    {
        if ($record instanceof Blog) {
            Cache::forget('blog.index');
            Cache::forget("blog.show.{$record->slug}");

            return;
        }

        if ($record instanceof Brand) {
            Cache::forget('home.brands');
            Cache::forget(Brand::NEW_HOME_CACHE_KEY);

            return;
        }

        $slug = $record instanceof PortfolioSubCategory ? $record->category_slug : (string) $record->category;

        Cache::forget('portfolio.categories.index');
        Cache::forget('home.featuredPortfolios');
        Cache::forget("portfolio.subcategories.{$slug}");
        Cache::forget('hire-us.subcategories');
        Cache::forget("hire-us.siblings.{$slug}");
        Cache::forget('hire-us.recommended-pool');
    }
}
