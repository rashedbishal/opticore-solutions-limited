<?php

namespace App\Support\Blog;

use App\Models\Blog;
use App\Models\BlogImage;
use App\Support\Media\PortfolioMediaConverter;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HtmlSanitizer\HtmlSanitizer;
use Symfony\Component\HtmlSanitizer\HtmlSanitizerConfig;

/**
 * The rich content of a blog post: what may be saved, and the life of the pictures inside it.
 *
 * Pictures: uploaded at once while writing (converted to WebP, kept as a row with no blog), they become the post's
 * only when it is saved with the picture still in its content. On every save the pictures the content no longer uses
 * are deleted from storage; a post that is deleted takes its pictures with it; pictures nobody saved are removed
 * after a day.
 */
class BlogContent
{
    public const DIRECTORY = 'blogs/content';

    /** the longest side of a picture inside a post (never enlarged) */
    public const EDGE = 1600;

    /** unsaved uploads are kept this long */
    public const KEEP_UNSAVED_HOURS = 24;

    /** Only these CSS settings survive in a style attribute, and only with plain values. */
    private const STYLES = [
        'color' => '/^(#[0-9a-f]{3,8}|rgba?\(\s*\d{1,3}\s*(,\s*\d{1,3}\s*){2}(,\s*(0|1|0?\.\d+)\s*)?\)|[a-z]{3,20})$/i',
        'background-color' => '/^(#[0-9a-f]{3,8}|rgba?\(\s*\d{1,3}\s*(,\s*\d{1,3}\s*){2}(,\s*(0|1|0?\.\d+)\s*)?\)|[a-z]{3,20})$/i',
        'text-align' => '/^(left|right|center|justify)$/',
        'font-size' => '/^\d{1,3}(\.\d+)?(px|em|rem|%)$/',
        'width' => '/^\d{1,4}(\.\d+)?(px|%)$/',
        'float' => '/^(left|right|none)$/',
    ];

    /** Cleans what the editor sends: keeps an allowed list of tags and settings, removes anything that could run code. */
    public static function sanitize(string $html): string
    {
        $config = (new HtmlSanitizerConfig)
            ->allowSafeElements()
            ->allowElement('figure', ['class', 'style'])
            ->allowElement('figcaption', ['style'])
            ->allowElement('img', ['src', 'alt', 'title', 'width', 'height', 'style', 'class', 'loading'])
            ->allowElement('table', ['class', 'style'])
            ->allowElement('colgroup')
            ->allowElement('col', ['span', 'style'])
            ->allowElement('thead')->allowElement('tbody')->allowElement('tfoot')
            ->allowElement('tr')
            ->allowElement('th', ['colspan', 'rowspan', 'colwidth', 'style'])
            ->allowElement('td', ['colspan', 'rowspan', 'colwidth', 'style'])
            ->allowElement('span', ['style'])
            ->allowElement('mark', ['style', 'data-color'])
            ->allowElement('p', ['style'])
            ->allowElement('h1', ['style'])->allowElement('h2', ['style'])->allowElement('h3', ['style'])
            ->allowElement('h4', ['style'])->allowElement('h5', ['style'])->allowElement('h6', ['style'])
            ->allowElement('li', ['style'])
            ->allowElement('div', ['class', 'data-youtube-video'])
            ->allowElement('iframe', ['src', 'width', 'height', 'title', 'allowfullscreen', 'frameborder', 'allow', 'class'])
            ->allowElement('a', ['href', 'target', 'rel', 'title'])
            ->allowLinkSchemes(['https', 'http', 'mailto', 'tel'])
            ->allowRelativeLinks(true)
            ->allowMediaSchemes(['https', 'http'])
            ->allowRelativeMedias(true)
            ->forceAttribute('a', 'rel', 'noopener noreferrer')
            ->withMaxInputLength(2_000_000);

        $clean = (new HtmlSanitizer($config))->sanitizeFor('body', $html);

        return self::tidy($clean);
    }

    /** Second pass over the cleaned HTML: style values are checked one by one, video frames may only be YouTube. */
    private static function tidy(string $html): string
    {
        if (trim($html) === '') {
            return '';
        }

        $dom = new \DOMDocument;
        $previous = libxml_use_internal_errors(true);
        $dom->loadHTML('<?xml encoding="utf-8" ?><body>'.$html.'</body>', LIBXML_HTML_NOIMPLIED | LIBXML_HTML_NODEFDTD);
        libxml_clear_errors();
        libxml_use_internal_errors($previous);

        $xpath = new \DOMXPath($dom);

        foreach (iterator_to_array($xpath->query('//*[@style]')) as $node) {
            $kept = [];

            foreach (explode(';', $node->getAttribute('style')) as $declaration) {
                [$name, $value] = array_pad(array_map('trim', explode(':', $declaration, 2)), 2, '');
                $name = strtolower($name);

                if (isset(self::STYLES[$name]) && preg_match(self::STYLES[$name], $value)) {
                    $kept[] = $name.': '.$value;
                }
            }

            $kept === [] ? $node->removeAttribute('style') : $node->setAttribute('style', implode('; ', $kept).';');
        }

        foreach (iterator_to_array($xpath->query('//iframe')) as $frame) {
            if (! preg_match('#^https://(www\.)?youtube(-nocookie)?\.com/embed/[A-Za-z0-9_-]{6,20}(\?[A-Za-z0-9_=&%.-]*)?$#', $frame->getAttribute('src'))) {
                $frame->parentNode?->removeChild($frame);
            }
        }

        foreach (iterator_to_array($xpath->query('//img')) as $image) {
            // pictures may only come from this site's own storage or from https addresses, never data: or relative tricks
            if (! preg_match('#^(https?://|/storage/)#i', $image->getAttribute('src'))) {
                $image->parentNode?->removeChild($image);
            }
        }

        $body = $dom->getElementsByTagName('body')->item(0);
        $out = '';

        foreach ($body->childNodes as $child) {
            $out .= $dom->saveHTML($child);
        }

        return $out;
    }

    /** Takes one uploaded picture, converts it to WebP at once and keeps it waiting for its post. */
    public function store(UploadedFile $file, ?int $adminId): BlogImage
    {
        $source = PortfolioMediaConverter::keepUpload($file);

        try {
            $made = app(PortfolioMediaConverter::class)->image($source, self::DIRECTORY, self::EDGE);
        } finally {
            Storage::disk('local')->delete($source);
        }

        return BlogImage::create(['path' => $made['path'], 'uploaded_by' => $adminId]);
    }

    public static function url(BlogImage $image): string
    {
        return '/storage/'.$image->path;
    }

    /** @return array<int, string> the storage paths of this site's own pictures used in the content */
    public static function usedPaths(string $html): array
    {
        preg_match_all('#/storage/('.preg_quote(self::DIRECTORY, '#').'/[A-Za-z0-9]+\.webp)#', $html, $found);

        return array_values(array_unique($found[1]));
    }

    /** After a save: pictures the content uses belong to the post, pictures it no longer uses are deleted. */
    public function sync(Blog $blog): void
    {
        $used = self::usedPaths((string) $blog->content);

        if ($used !== []) {
            BlogImage::query()->whereIn('path', $used)->where(fn ($q) => $q->whereNull('blog_id')->orWhere('blog_id', $blog->id))->update(['blog_id' => $blog->id]);
        }

        BlogImage::query()->where('blog_id', $blog->id)->whereNotIn('path', $used)->get()->each(fn (BlogImage $image) => $this->remove($image));
    }

    /** A post is deleted: all its pictures go. */
    public function removeAll(Blog $blog): void
    {
        BlogImage::query()->where('blog_id', $blog->id)->get()->each(fn (BlogImage $image) => $this->remove($image));
    }

    /** Daily: pictures uploaded while writing that no post ever kept. */
    public function pruneUnsaved(): int
    {
        $old = BlogImage::query()->whereNull('blog_id')->where('created_at', '<', now()->subHours(self::KEEP_UNSAVED_HOURS))->get();
        $old->each(fn (BlogImage $image) => $this->remove($image));

        return $old->count();
    }

    private function remove(BlogImage $image): void
    {
        Storage::disk(config('portfolio-media.disk'))->delete($image->path);
        $image->delete();
    }
}
