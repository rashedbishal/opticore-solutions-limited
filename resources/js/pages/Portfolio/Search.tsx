import { Head, Link, router } from '@inertiajs/react';
import { useState } from 'react';

interface Props {
    q: string;
    items: { id: number; title: string; client: string | null }[];
}

export default function PortfolioSearch({ q, items }: Props) {
    const [term, setTerm] = useState(q);

    return (
        <div className="mx-auto max-w-3xl px-4 py-24">
            <Head title="Search our work" />
            <h1 className="mb-6 text-3xl font-black text-foreground">
                Search our work
            </h1>
            <form
                onSubmit={(e) => {
                    e.preventDefault();
                    router.get('/old-web/portfolio-search', { q: term });
                }}
                className="flex gap-2"
            >
                <input
                    type="search"
                    aria-label="Search the portfolio"
                    placeholder="Title, client, category or keyword"
                    value={term}
                    onChange={(e) => setTerm(e.target.value)}
                    className="min-w-0 flex-1 rounded-xl border border-theme bg-theme-surface px-4 py-3 text-sm"
                />
                <button
                    type="submit"
                    className="rounded-xl bg-foreground px-5 text-xs font-black tracking-widest text-background uppercase"
                >
                    Search
                </button>
            </form>
            {q.length >= 2 && items.length === 0 && (
                <p className="mt-6 text-sm text-theme-muted">
                    Nothing found for &quot;{q}&quot;.
                </p>
            )}
            <ul className="mt-6 space-y-2">
                {items.map((item) => (
                    <li key={item.id} className="neo-panel rounded-2xl p-4">
                        <Link
                            href={`/old-web/portfolio-item/${item.id}`}
                            className="font-bold text-cyan-500"
                        >
                            {item.title}
                        </Link>
                        {item.client && (
                            <span className="ml-2 text-sm text-theme-muted">
                                for {item.client}
                            </span>
                        )}
                    </li>
                ))}
            </ul>
        </div>
    );
}
