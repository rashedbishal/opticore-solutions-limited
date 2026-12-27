import type { KeyboardEvent } from 'react';
import { ChevronDown, Search, X } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';

/**
 * The icon field for a category: a dropdown panel with a search box and a grid of every Lucide icon, each drawn in
 * the purple gradient the home page's service buttons use, so what is picked is what shows there. The icons come from
 * /data/lucide-icons.json (built by scripts/icons/build-lucide-icons.mjs; the server reads the same file).
 */

/** The gradient of the home page's service button icons (measured from the original six): light lavender to purple. */
export const ICON_GRADIENT_STOPS: [number, string][] = [
    [0, '#b8b6e6'],
    [0.34, '#a791e8'],
    [0.67, '#956be8'],
    [1, '#8851ea'],
];

const PAGE = 150;
let catalogue: Promise<Record<string, string>> | null = null;

function loadCatalogue(): Promise<Record<string, string>> {
    catalogue ??= fetch('/data/lucide-icons.json').then((response) => {
        if (!response.ok) {
            throw new Error('The icon list could not be loaded.');
        }

        return response.json() as Promise<Record<string, string>>;
    });

    return catalogue;
}

/** "ArrowUpRight" → "arrow up right" (what a search matches against) */
const words = (name: string): string =>
    name.replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase();

function GradientIcon({
    markup,
    gradientId,
    size,
}: {
    markup: string;
    gradientId: string;
    size: number;
}) {
    return (
        <svg
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="none"
            stroke={`url(#${gradientId})`}
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            dangerouslySetInnerHTML={{ __html: markup }}
        />
    );
}

export default function IconPicker({
    value,
    onChange,
    id,
}: {
    value: string;
    onChange: (name: string) => void;
    id?: string;
}) {
    const gradientId = `${useId().replace(/:/g, '')}-icon-gradient`;
    const [icons, setIcons] = useState<Record<string, string> | null>(null);
    const [failed, setFailed] = useState(false);
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');
    const [shown, setShown] = useState(PAGE);
    const field = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        let alive = true;
        loadCatalogue()
            .then((data) => alive && setIcons(data))
            .catch(() => alive && setFailed(true));

        return () => {
            alive = false;
        };
    }, []);

    const names = icons ? Object.keys(icons) : [];
    const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
    const matches = terms.length
        ? names.filter((name) => {
              const text = words(name);

              return terms.every((term) => text.includes(term));
          })
        : names;
    const visible = matches.slice(0, shown);

    const choose = (name: string) => {
        onChange(name);
        setOpen(false);
        field.current?.focus();
    };
    const onKey = (name: string) => (e: KeyboardEvent) => {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            choose(name);
        }
    };

    return (
        <div>
            <svg
                width="0"
                height="0"
                className="absolute"
                aria-hidden="true"
                focusable="false"
            >
                <defs>
                    <linearGradient
                        id={gradientId}
                        gradientUnits="userSpaceOnUse"
                        x1="0"
                        y1="2"
                        x2="0"
                        y2="22"
                    >
                        {ICON_GRADIENT_STOPS.map(([offset, color]) => (
                            <stop
                                key={offset}
                                offset={offset}
                                stopColor={color}
                            />
                        ))}
                    </linearGradient>
                </defs>
            </svg>

            <button
                ref={field}
                id={id}
                type="button"
                aria-haspopup="listbox"
                aria-expanded={open}
                onClick={() => setOpen((o) => !o)}
                className="flex w-full items-center gap-3 rounded-lg px-4 py-2 text-left text-sm"
            >
                {value && icons?.[value] ? (
                    <GradientIcon
                        markup={icons[value]}
                        gradientId={gradientId}
                        size={26}
                    />
                ) : (
                    <span className="inline-block h-[26px] w-[26px] rounded-md border border-dashed border-zinc-400/50" />
                )}
                <span className="flex-1 truncate">
                    {value || 'No icon (choose one)'}
                </span>
                <ChevronDown
                    className={`h-4 w-4 transition-transform ${open ? 'rotate-180' : ''}`}
                />
            </button>

            {open && (
                <div
                    data-plain
                    onKeyDown={(e) => {
                        if (e.key === 'Escape') {
                            e.stopPropagation();
                            setOpen(false);
                            field.current?.focus();
                        }
                    }}
                    className="mt-2 rounded-xl border border-white/10 p-3"
                >
                    <div className="relative mb-3">
                        <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                        <input
                            type="search"
                            value={query}
                            onChange={(e) => {
                                setQuery(e.target.value);
                                setShown(PAGE);
                            }}
                            placeholder={`Search ${names.length || ''} icons (for example: video, home, chart)`}
                            aria-label="Search icons"
                            className="block w-full text-sm"
                            style={{ paddingLeft: 40 }}
                            autoFocus
                        />
                    </div>

                    {failed && (
                        <p className="py-6 text-center text-sm text-red-400">
                            The icon list could not be loaded. Reload the page.
                        </p>
                    )}
                    {!failed && !icons && (
                        <p className="py-6 text-center text-sm text-zinc-400">
                            Loading icons…
                        </p>
                    )}

                    {icons && (
                        <div
                            role="listbox"
                            aria-label="Icons"
                            className="grid max-h-72 grid-cols-[repeat(auto-fill,minmax(46px,1fr))] gap-1.5 overflow-y-auto pr-1"
                        >
                            <div
                                role="option"
                                aria-selected={value === ''}
                                tabIndex={0}
                                title="No icon"
                                onClick={() => choose('')}
                                onKeyDown={onKey('')}
                                className={`flex h-11 cursor-pointer items-center justify-center rounded-xl text-zinc-400 hover:bg-violet-500/10 ${value === '' ? 'bg-violet-500/15 ring-1 ring-violet-500/50' : ''}`}
                            >
                                <X className="h-5 w-5" />
                            </div>
                            {visible.map((name) => (
                                <div
                                    key={name}
                                    role="option"
                                    aria-selected={value === name}
                                    aria-label={name}
                                    tabIndex={0}
                                    title={name}
                                    onClick={() => choose(name)}
                                    onKeyDown={onKey(name)}
                                    className={`flex h-11 cursor-pointer items-center justify-center rounded-xl hover:bg-violet-500/10 ${value === name ? 'bg-violet-500/15 ring-1 ring-violet-500/50' : ''}`}
                                >
                                    <GradientIcon
                                        markup={icons[name]}
                                        gradientId={gradientId}
                                        size={26}
                                    />
                                </div>
                            ))}
                            {matches.length === 0 && (
                                <p className="col-span-full py-6 text-center text-sm text-zinc-400">
                                    No icon matches &ldquo;{query}&rdquo;.
                                </p>
                            )}
                        </div>
                    )}

                    {icons && matches.length > shown && (
                        <button
                            type="button"
                            onClick={() => setShown((n) => n + PAGE)}
                            className="mt-3 w-full rounded-lg px-4 py-2 text-sm"
                        >
                            Show more ({matches.length - shown} more)
                        </button>
                    )}
                </div>
            )}
        </div>
    );
}
