interface Option {
    value: string;
    label: string;
    preview_url?: string | null;
}

/** The player address for a YouTube or Vimeo link, or null for anything else. */
function embedUrl(url: string): string | null {
    const youtube = url.match(
        /(?:youtube\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/,
    );

    if (youtube) {
        return `https://www.youtube-nocookie.com/embed/${youtube[1]}`;
    }

    const vimeo = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);

    return vimeo ? `https://player.vimeo.com/video/${vimeo[1]}` : null;
}

function Preview({ url, label }: { url: string; label: string }) {
    const embed = embedUrl(url);
    const path = url.split('?')[0].toLowerCase();

    if (embed) {
        return (
            <iframe
                src={embed}
                title={label}
                loading="lazy"
                allowFullScreen
                className="aspect-video w-full rounded-lg"
            />
        );
    }

    if (/\.(jpe?g|png|webp|gif|avif)$/.test(path)) {
        return (
            <img
                src={url}
                alt={label}
                loading="lazy"
                className="w-full rounded-lg"
            />
        );
    }

    if (/\.(mp4|webm)$/.test(path)) {
        return (
            <video
                src={url}
                controls
                preload="metadata"
                className="w-full rounded-lg"
            />
        );
    }

    return (
        <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sm font-bold text-cyan-500"
        >
            Open the example →
        </a>
    );
}

/**
 * Examples of what each choice looks like, under the question.
 */
export default function OptionPreviews({ options }: { options: Option[] }) {
    // Only web addresses: an option could otherwise carry a script link.
    const shown = options.filter((o) =>
        /^https?:\/\//i.test(o.preview_url ?? ''),
    );

    if (shown.length === 0) {
        return null;
    }

    return (
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {shown.map((option) => (
                <figure key={option.value}>
                    <Preview
                        url={option.preview_url as string}
                        label={option.label}
                    />
                    <figcaption className="mt-1 text-xs text-theme-muted">
                        {option.label}
                    </figcaption>
                </figure>
            ))}
        </div>
    );
}
