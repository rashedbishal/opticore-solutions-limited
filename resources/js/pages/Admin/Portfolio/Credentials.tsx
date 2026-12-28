import type { ReactNode } from 'react';
import { router, useForm } from '@inertiajs/react';
import { QUIET_DANGER } from '@/cms-glass/buttons';
import AdminLayout from '@/components/Layout/AdminLayout';
import { askDelete } from '@/lib/ask';

interface Item {
    id: number;
    title: string;
    body: string | null;
    sort_order: number;
    is_active: boolean;
}

const FIELD =
    'rounded-lg border border-white/8 bg-[#060c1a] px-3 py-2 text-sm text-white';

export default function Credentials({ items }: { items: Item[] }) {
    const form = useForm({ title: '', body: '', sort_order: '0' });

    return (
        <div className="mx-auto max-w-3xl space-y-4 text-sm text-zinc-300">
            <h1 className="text-2xl font-bold text-white">Who Are We? items</h1>

            <p className="text-zinc-400">
                These appear on the "Who Are We?" page after the usual content:
                awards, certificates, partners and so on.
            </p>
            <form
                onSubmit={(e) => {
                    e.preventDefault();
                    form.post('/admin/portfolio-credentials', {
                        preserveScroll: true,
                        onSuccess: () => form.reset(),
                    });
                }}
                className="grid gap-2 sm:grid-cols-2"
            >
                <input
                    aria-label="Title"
                    placeholder="Title"
                    value={form.data.title}
                    onChange={(e) => form.setData('title', e.target.value)}
                    className={FIELD}
                />
                <input
                    aria-label="Order"
                    type="number"
                    min={0}
                    value={form.data.sort_order}
                    onChange={(e) => form.setData('sort_order', e.target.value)}
                    className={FIELD}
                />
                <textarea
                    aria-label="Details"
                    placeholder="A few words (optional)"
                    rows={2}
                    value={form.data.body}
                    onChange={(e) => form.setData('body', e.target.value)}
                    className={`${FIELD} sm:col-span-2`}
                />
                <button
                    type="submit"
                    disabled={form.processing || !form.data.title}
                    className="rounded-lg border border-white/10 px-3 py-2 disabled:opacity-40 sm:col-span-2"
                >
                    Add
                </button>
            </form>
            <ul className="space-y-2">
                {items.map((i) => (
                    <li
                        key={i.id}
                        className="flex items-start gap-3 rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-3"
                    >
                        <span className="flex-1">
                            <strong className="text-white">{i.title}</strong>
                            {i.body && <span className="block">{i.body}</span>}
                        </span>
                        <label className="flex items-center gap-1 text-xs">
                            <input
                                type="checkbox"
                                checked={i.is_active}
                                onChange={(e) =>
                                    router.put(
                                        `/admin/portfolio-credentials/${i.id}`,
                                        { is_active: e.target.checked },
                                        { preserveScroll: true },
                                    )
                                }
                            />
                            Shown
                        </label>
                        <button
                            type="button"
                            className={QUIET_DANGER}
                            onClick={async () =>
                                (await askDelete(i.title, 'Remove')) &&
                                router.delete(
                                    `/admin/portfolio-credentials/${i.id}`,
                                    {
                                        preserveScroll: true,
                                    },
                                )
                            }
                        >
                            Remove
                        </button>
                    </li>
                ))}
            </ul>
        </div>
    );
}

Credentials.layout = (page: ReactNode) => (
    <AdminLayout title="Who Are We? items">{page}</AdminLayout>
);
