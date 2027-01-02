<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Jobs\ConvertPortfolioMedia;
use App\Models\PageContent;
use App\Models\StagedThumbnail;
use App\Support\ConcurrentEdit;
use App\Support\Media\PortfolioMediaConverter;
use App\Support\Media\StagedImages;
use App\Support\Pages\PageDefaults;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/**
 * The About Us, Privacy Policy and Terms & Conditions pages (the Website section): their words, the Managing Director's
 * picture and the team's pictures. Pictures are shrunk and saved as WebP, like every other CMS picture.
 */
class SitePagesController extends Controller
{
    /** A heading used by the automated-replies section, which the Privacy page adds itself while the assistant is on. */
    private const RESERVED_IDS = ['automated-chat-replies'];

    public function index(): Response
    {
        $pages = [];

        foreach (PageDefaults::KEYS as $key) {
            $row = PageContent::query()->where('key', $key)->first() ?? new PageContent(['key' => $key]);
            $content = $row->exists ? $row->content : PageDefaults::for($key);

            if ($key === 'about') {
                $content['md']['image_url'] = self::url($content['md']['image'] ?? null);
                $content['team'] = array_map(fn (array $member): array => $member + ['id' => null, 'photo_url' => self::url($member['photo'] ?? null)], $content['team'] ?? []);
            }

            $pages[$key] = ['content' => $content, 'version' => $row->exists ? ConcurrentEdit::version($row) : 0, 'saved' => $row->exists];
        }

        return Inertia::render('Admin/SitePages/Index', ['pages' => $pages]);
    }

    public function update(Request $request, string $page): RedirectResponse
    {
        abort_unless(in_array($page, PageDefaults::KEYS, true), 404);

        $row = PageContent::query()->firstOrNew(['key' => $page]);
        ConcurrentEdit::guard($request, $row);

        $old = $row->exists ? $row->content : PageDefaults::for($page);
        $uploads = [];
        $content = $page === 'about' ? $this->about($request, $old, $uploads) : $this->legal($request);

        $row->content = $content;
        $row->save();
        PageContent::forgetCache($page);

        // pictures that are no longer used go away once the new content is safely stored
        $this->removeUnused($old, $content);

        // Content optimization: each new picture is converted in the background (to WebP, at the size it is shown)
        foreach ($uploads as $source) {
            ConvertPortfolioMedia::dispatch(ConvertPortfolioMedia::ABOUT, $row->id, $source)->afterCommit();
        }

        return back()->with('success', match ($page) {
            'about' => 'The About Us page was saved.',
            'privacy' => 'The Privacy Policy was saved.',
            default => 'The Terms & Conditions were saved.',
        });
    }

    /**
     * @param  array<string, mixed>  $old
     * @param  array<int, string>  $uploads  filled with the kept uploads that still have to be converted
     * @return array<string, mixed>
     */
    private function about(Request $request, array $old, array &$uploads): array
    {
        $request->validate([
            'kicker' => ['nullable', 'string', 'max:60'],
            'heading' => ['required', 'string', 'max:300'],
            'md' => ['required', 'array'],
            'md.kicker' => ['nullable', 'string', 'max:100'],
            'md.heading' => ['required', 'string', 'max:200'],
            'md.quote' => ['nullable', 'string', 'max:1000'],
            'md.paragraphs' => ['nullable', 'array', 'max:10'],
            'md.paragraphs.*' => ['nullable', 'string', 'max:2000'],
            'md.name' => ['required', 'string', 'max:100'],
            'md.title' => ['nullable', 'string', 'max:150'],
            'md.image_file' => ['nullable', 'file'],
            'md.staged_image' => ['nullable', 'integer'],
            'md.remove_image' => ['nullable', 'boolean'],
            'team' => ['nullable', 'array', 'max:60'],
            'team.*.id' => ['nullable', 'string', 'max:40'],
            'team.*.name' => ['required', 'string', 'max:100'],
            'team.*.role' => ['nullable', 'string', 'max:100'],
            'team.*.photo_file' => ['nullable', 'file'],
            'team.*.staged_photo' => ['nullable', 'integer'],
            'team.*.remove_photo' => ['nullable', 'boolean'],
        ], [
            'team.*.name.required' => 'Every team member needs a name.',
        ], [
            'kicker' => 'small label', 'heading' => 'heading', 'md.kicker' => 'message label', 'md.heading' => 'message heading',
            'md.quote' => 'quote', 'md.paragraphs' => 'message', 'md.paragraphs.*' => 'message paragraph', 'md.name' => 'Managing Director\'s name',
            'md.title' => 'Managing Director\'s job title', 'team' => 'team', 'team.*.role' => 'team role',
        ]);

        $md = (array) $request->input('md');
        $mdPicture = $this->picture($request, 'md.image_file', ! empty($md['remove_image']), $old['md'] ?? [], 'image', $uploads, $md['staged_image'] ?? null, 'about_md', 'md.staged_image');

        // a kept member is found by the id the page gave it, so a reordered or renamed member keeps their photo
        $before = [];

        foreach ($old['team'] ?? [] as $member) {
            if (isset($member['id'])) {
                $before[$member['id']] = $member;
            }
        }

        $team = [];

        foreach (array_values((array) $request->input('team', [])) as $index => $member) {
            $id = (string) ($member['id'] ?? '');
            $known = $before[$id] ?? [];
            $picture = $this->picture($request, "team.{$index}.photo_file", ! empty($member['remove_photo']), $known, 'photo', $uploads, $member['staged_photo'] ?? null, 'about_team', "team.{$index}.staged_photo");

            $team[] = ['id' => $known === [] ? (string) Str::uuid() : $id, 'name' => trim((string) $member['name']), 'role' => trim((string) ($member['role'] ?? ''))] + $picture;
        }

        return [
            'kicker' => self::text($request->input('kicker')),
            'heading' => trim((string) $request->input('heading')),
            'md' => [
                'kicker' => self::text($md['kicker'] ?? null),
                'heading' => trim((string) $md['heading']),
                'quote' => self::text($md['quote'] ?? null),
                'paragraphs' => self::lines($md['paragraphs'] ?? []),
                'name' => trim((string) $md['name']),
                'title' => self::text($md['title'] ?? null),
            ] + $mdPicture,
            'team' => $team,
        ];
    }

    /**
     * One picture slot (`$field`, `{$field}_status`, `{$field}_error`, `{$field}_source`). Untouched, it keeps what it
     * held: the finished picture, or an upload still being converted. A new file is kept on the private disk and
     * waits for the conversion job; the old picture stays until the new one is Ready.
     *
     * @param  array<string, mixed>  $held  what the slot held before
     * @param  array<int, string>  $uploads
     * @return array<string, mixed>
     */
    private function picture(Request $request, string $fileKey, bool $remove, array $held, string $field, array &$uploads, mixed $stagedId = null, string $stagedKind = 'about_md', string $stagedKey = ''): array
    {
        // a picture picked in the form was converted at once: the finished file is put in the slot
        $staged = StagedImages::ready($stagedId, $stagedKind, $stagedKey);

        if ($staged) {
            $staged->delete();

            return [$field => $staged->path];
        }

        $slot = array_filter([
            $field => $held[$field] ?? null,
            "{$field}_status" => $held["{$field}_status"] ?? null,
            "{$field}_error" => $held["{$field}_error"] ?? null,
            "{$field}_source" => $held["{$field}_source"] ?? null,
        ], fn ($value): bool => $value !== null);

        if ($request->hasFile($fileKey)) {
            $file = $request->file($fileKey);

            if (! $file instanceof UploadedFile || PortfolioMediaConverter::kindOf($file, $fileKey) !== PortfolioMediaConverter::IMAGE) {
                throw ValidationException::withMessages([$fileKey => 'Upload a picture here (JPG, PNG, WebP, GIF, HEIC, AVIF and similar), not a video.']);
            }

            $source = PortfolioMediaConverter::keepUpload($file);
            $uploads[] = $source;

            return array_merge(Arr::except($slot, ["{$field}_error"]), ["{$field}_status" => 'processing', "{$field}_source" => $source]);
        }

        // the picture is taken away, finished or still waiting
        return $remove ? [] : $slot;
    }

    /** Picking the Managing Director's picture or a team photo: kept and converted at once; saving the page attaches it. */
    public function stagePhoto(Request $request, string $kind): JsonResponse
    {
        abort_unless(in_array($kind, ['md', 'team'], true), 404);

        return StagedImages::stage($request, 'about_'.$kind, 'Upload a picture here (JPG, PNG, WebP, GIF, HEIC, AVIF and similar), not a video.');
    }

    public function stagedPhotoStatus(string $kind, StagedThumbnail $staged): JsonResponse
    {
        abort_unless(in_array($kind, ['md', 'team'], true) && $staged->kind === 'about_'.$kind, 404);

        return StagedImages::state($staged);
    }

    /**
     * @return array<string, mixed>
     */
    private function legal(Request $request): array
    {
        $request->validate([
            'sections' => ['required', 'array', 'min:1', 'max:40'],
            'sections.*.title' => ['required', 'string', 'max:150'],
            'sections.*.body' => ['required', 'array', 'min:1', 'max:30'],
            'sections.*.body.*' => ['nullable', 'string', 'max:3000'],
        ], [
            'sections.required' => 'Add at least one section.',
            'sections.min' => 'Add at least one section.',
            'sections.*.title.required' => 'Every section needs a title.',
            'sections.*.body.required' => 'Every section needs at least one paragraph.',
            'sections.*.body.min' => 'Every section needs at least one paragraph.',
        ], [
            'sections' => 'sections', 'sections.*.body' => 'paragraphs', 'sections.*.body.*' => 'paragraph',
        ]);

        $used = self::RESERVED_IDS;
        $sections = [];

        foreach (array_values((array) $request->input('sections')) as $position => $section) {
            $body = self::lines($section['body'] ?? []);

            if ($body === []) {
                throw ValidationException::withMessages(["sections.{$position}.body" => 'Every section needs at least one paragraph.']);
            }

            $base = Str::slug((string) $section['title']) ?: 'section-'.($position + 1);
            $id = $base;

            for ($n = 2; in_array($id, $used, true); $n++) {
                $id = "{$base}-{$n}";
            }

            $used[] = $id;
            $sections[] = ['id' => $id, 'title' => trim((string) $section['title']), 'body' => $body];
        }

        return ['sections' => $sections];
    }

    /**
     * @param  array<string, mixed>  $old
     * @param  array<string, mixed>  $new
     */
    private function removeUnused(array $old, array $new): void
    {
        $held = fn (array $content, string $field, string $suffix): array => array_filter([
            $content['md'][$field.$suffix] ?? null,
            ...array_column($content['team'] ?? [], 'photo'.$suffix),
        ]);

        // finished pictures this screen made (only those), and uploads that were waiting on the private disk
        $pictures = array_diff($held($old, 'image', ''), $held($new, 'image', ''));
        $sources = array_diff($held($old, 'image', '_source'), $held($new, 'image', '_source'));

        Storage::disk('public')->delete(array_values(array_filter($pictures, fn (string $path): bool => str_starts_with($path, 'pages/'))));
        Storage::disk('local')->delete(array_values($sources));
    }

    /**
     * @param  array<int, mixed>  $values
     * @return array<int, string>
     */
    private static function lines(array $values): array
    {
        return array_values(array_filter(array_map(fn ($line): string => trim((string) $line), $values), fn (string $line): bool => $line !== ''));
    }

    private static function text(mixed $value): ?string
    {
        $text = trim((string) $value);

        return $text === '' ? null : $text;
    }

    public static function url(?string $path): ?string
    {
        return $path === null || $path === '' ? null : Storage::disk('public')->url($path);
    }
}
