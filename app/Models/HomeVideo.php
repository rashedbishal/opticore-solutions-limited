<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\Storage;

class HomeVideo extends Model
{
    use Auditable;

    public const PROCESSING = 'processing';

    public const READY = 'ready';

    public const FAILED = 'failed';

    public const VIDEO = 'video';

    public const IMAGE = 'image';

    protected $fillable = [
        'list', 'kind', 'category_id', 'title', 'description', 'status', 'source_path', 'video_path', 'poster_path', 'width', 'height', 'duration',
        'size_bytes', 'error', 'is_active', 'sort_order',
    ];

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
            'duration' => 'float',
        ];
    }

    /** @param Builder<HomeVideo> $query */
    public function scopeInList(Builder $query, string $list): Builder
    {
        return $query->where('list', $list)->orderBy('sort_order')->orderBy('id');
    }

    /** @return BelongsTo<Category, $this> */
    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }

    public function isImage(): bool
    {
        return $this->kind === self::IMAGE;
    }

    public function url(): ?string
    {
        return $this->video_path ? Storage::disk(config('home-videos.disk'))->url($this->video_path) : null;
    }

    public function posterUrl(): ?string
    {
        // (an image is its own thumbnail)
        if ($this->isImage()) {
            return $this->url();
        }

        return $this->poster_path ? Storage::disk(config('home-videos.disk'))->url($this->poster_path) : null;
    }

    /** Removes every file of this video (the upload, the WebM and the still). */
    public function deleteFiles(): void
    {
        if ($this->source_path) {
            Storage::disk('local')->delete($this->source_path);
        }

        $public = Storage::disk(config('home-videos.disk'));

        foreach ([$this->video_path, $this->poster_path] as $path) {
            if ($path) {
                $public->delete($path);
            }
        }
    }

    /**
     * What the new home page plays: for each list its ready, active items in order (address, title, description). A swarm
     * item also carries its kind (video or image) and its category's slug. The page plays 8 at a time and rolls the rest
     * in. An empty list makes the page use its built-in clips.
     *
     * @return array{reels: list<array<string, mixed>>, swarm: list<array<string, mixed>>}
     */
    public static function forHomePage(): array
    {
        $lists = [];

        foreach (config('home-videos.lists') as $list) {
            $lists[$list] = static::query()
                ->inList($list)
                ->with('category:id,slug')
                ->where('status', self::READY)
                ->where('is_active', true)
                ->get()
                ->filter(fn (self $video) => $video->url() !== null)
                ->map(fn (self $video) => array_filter([
                    'url' => $video->url(),
                    'title' => $video->title,
                    'description' => $video->description,
                    'kind' => $list === 'swarm' ? $video->kind : null,
                    'category' => $list === 'swarm' ? $video->category?->slug : null,
                    // a small picture of a video, so a weak phone need not download the video to take a frame of it
                    'poster' => $video->kind === self::VIDEO ? $video->posterUrl() : null,
                ], fn ($value, $key) => ! in_array($key, ['kind', 'category', 'poster'], true) || $value !== null, ARRAY_FILTER_USE_BOTH))
                ->values()
                ->all();
        }

        return $lists;
    }
}
