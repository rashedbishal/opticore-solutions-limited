import type { ReactNode } from 'react';
import { Link, router } from '@inertiajs/react';
import { useState } from 'react';
import { QUIET } from '@/cms-glass/buttons';
import { SaveAction } from '@/components/Admin/RowActions';
import AdminLayout from '@/components/Layout/AdminLayout';
import adminRoutes from '@/routes/admin';

const INPUT =
    'rounded-lg border border-white/8 bg-white/4 px-2 py-1.5 text-sm text-white outline-none focus:border-violet-500/50';

interface Item {
    id: number;
    title: string;
    client_name: string | null;
    show_client_name: boolean;
    keywords: string | null;
}

interface Props {
    items: {
        data: Item[];
        prev_page_url: string | null;
        next_page_url: string | null;
    };
}

function Row({ item }: { item: Item }) {
    const [client, setClient] = useState(item.client_name ?? '');
    const [show, setShow] = useState(item.show_client_name);
    const [keywords, setKeywords] = useState(item.keywords ?? '');

    return (
        <li className="flex flex-wrap items-center gap-2 border-t border-white/5 py-2">
            <span className="w-48 truncate text-white">{item.title}</span>
            <input
                aria-label={`Client of ${item.title}`}
                placeholder="Client"
                value={client}
                onChange={(e) => setClient(e.target.value)}
                className={`${INPUT} w-52`}
            />
            <label className="flex items-center gap-1 text-xs">
                <input
                    type="checkbox"
                    checked={show}
                    onChange={(e) => setShow(e.target.checked)}
                />
                Show name publicly
            </label>
            <div className="flex min-w-0 flex-1 basis-60 items-center gap-2">
                <input
                    aria-label={`Keywords for ${item.title}`}
                    placeholder="Keywords"
                    value={keywords}
                    onChange={(e) => setKeywords(e.target.value)}
                    className={`${INPUT} min-w-0 flex-1`}
                />
                <SaveAction
                    label="Save"
                    type="button"
                    onClick={() =>
                        router.put(
                            adminRoutes.portfolios.details.update.url(item.id),
                            {
                                client_name: client || null,
                                show_client_name: show,
                                keywords: keywords || null,
                            },
                            { preserveScroll: true },
                        )
                    }
                />
            </div>
        </li>
    );
}

export default function Details({ items }: Props) {
    return (
        <div className="mx-auto max-w-5xl space-y-4 text-sm text-zinc-300">
            <h1 className="text-2xl font-bold text-white">
                Portfolio search details
            </h1>
            <ul>
                {items.data.map((item) => (
                    <Row key={item.id} item={item} />
                ))}
            </ul>
            <div className="flex justify-between text-cyan-300">
                {items.prev_page_url ? (
                    <Link className={QUIET} href={items.prev_page_url}>
                        ← Newer
                    </Link>
                ) : (
                    <span />
                )}
                {items.next_page_url && (
                    <Link className={QUIET} href={items.next_page_url}>
                        Older →
                    </Link>
                )}
            </div>
        </div>
    );
}

Details.layout = (page: ReactNode) => (
    <AdminLayout title="Portfolio details">{page}</AdminLayout>
);
