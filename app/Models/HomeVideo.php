<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Storage;

class HomeVideo extends Model
{
    use Auditable;

    public const PROCESSING = 'processing';

    public const READY = 'ready';

    public const FAILED = 'failed';

    protected $fillable = [
        'list', 'title', 'description', 'status', 'source_path', 'video_path', 'poster_path', 'width', 'height', 'duration',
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

    public function url(): ?string
    {
        return $this->video_path ? Storage::disk(config('home-videos.disk'))->url($this->video_path) : null;
    }

    public function posterUrl(): ?string
    {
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
     * What the new home page plays: for each list its ready, active videos in order (address, title, description). The page plays
     * 8 at a time and rolls the rest in. An empty list makes the page use its built-in clips.
     *
     * @return array{reels: list<array{url: string, title: string, description: ?string}>, swarm: list<array{url: string, title: string, description: ?string}>}
     */
    public static function forHomePage(): array
    {
        $lists = [];

        foreach (config('home-videos.lists') as $list) {
            $lists[$list] = static::query()
                ->inList($list)
                ->where('status', self::READY)
                ->where('is_active', true)
                ->get()
                ->filter(fn (self $video) => $video->url() !== null)
                ->map(fn (self $video) => [
                    'url' => $video->url(),
                    'title' => $video->title,
                    'description' => $video->description,
                ])
                ->values()
                ->all();
        }

        return $lists;
    }
}
