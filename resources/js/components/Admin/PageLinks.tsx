import { Link } from '@inertiajs/react';

export interface Paging {
    total: number;
    from: number | null;
    to: number | null;
    links: { url: string | null; label: string; active: boolean }[];
}

/** "Showing 1–25 of 80" and the page numbers under a long list. */
export default function PageLinks({
    paging,
    noun,
}: {
    paging: Paging;
    noun: string;
}) {
    return (
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-zinc-400">
            <span>
                {paging.total === 0
                    ? `0 ${noun}`
                    : `Showing ${paging.from}–${paging.to} of ${paging.total}`}
            </span>
            {paging.links.length > 3 && (
                <div className="flex flex-wrap gap-1">
                    {paging.links.map((link, index) => {
                        const label = link.label
                            .replace('&laquo;', '«')
                            .replace('&raquo;', '»');

                        return link.url ? (
                            <Link
                                key={index}
                                href={link.url}
                                preserveState
                                preserveScroll
                                className={`rounded-lg px-3 py-1.5 ${link.active ? 'bg-violet-600 text-white' : 'border border-white/10 text-zinc-300'}`}
                            >
                                {label}
                            </Link>
                        ) : (
                            <span
                                key={index}
                                className="px-3 py-1.5 text-zinc-600"
                            >
                                {label}
                            </span>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
