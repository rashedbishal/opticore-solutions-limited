import { Head, Link, router } from '@inertiajs/react';
import { QUIET } from '@/cms-glass/buttons';
import { securityLayout } from '@/cms-glass/securityLayout';
import { askWhy } from '@/lib/ask';

interface Props {
    records: {
        type: string;
        id: string;
        kind: string;
        name: string;
        deleted: string;
        erasable?: boolean;
    }[];
}

export default function RecycleBin({ records }: Props) {
    return (
        <div className="mx-auto max-w-3xl px-4 py-16 text-sm text-foreground">
            <Head title="Recycle bin" />
            <h1 className="text-3xl font-black">Recycle bin</h1>
            <p className="mt-1 text-theme-muted">
                Deleted records are kept and can be restored.
            </p>
            {records.length === 0 && <p className="mt-6">It is empty.</p>}
            <ul className="mt-6 space-y-2">
                {records.map((r) => (
                    <li
                        key={`${r.type}-${r.id}`}
                        className="neo-panel flex items-center gap-3 rounded-2xl p-4"
                    >
                        <span className="flex-1">
                            <strong>{r.name}</strong> · {r.kind}
                            <span className="block text-xs text-theme-muted">
                                deleted {r.deleted}
                            </span>
                        </span>
                        <button
                            type="button"
                            className="rounded-lg border border-theme px-3 py-1 text-xs font-bold"
                            onClick={() =>
                                router.post(
                                    `/screen/recycle-bin/${r.type}/${r.id}`,
                                    {},
                                    { preserveScroll: true },
                                )
                            }
                        >
                            Restore
                        </button>
                        {r.erasable && (
                            <button
                                type="button"
                                className="rounded-lg border border-red-500/40 px-3 py-1 text-xs font-bold text-red-500"
                                onClick={async () => {
                                    const reason = await askWhy(
                                        'Why erase this for good?',
                                        {
                                            detail: 'It cannot be undone. Write at least 5 characters.',
                                            yes: 'Erase',
                                            danger: true,
                                        },
                                    );

                                    if (reason && reason.trim().length >= 5) {
                                        router.delete(
                                            `/screen/recycle-bin/${r.type}/${r.id}`,
                                            {
                                                data: { reason },
                                                preserveScroll: true,
                                            },
                                        );
                                    }
                                }}
                            >
                                Erase
                            </button>
                        )}
                    </li>
                ))}
            </ul>
            <Link href="/admin" className={`${QUIET} mt-6`}>
                ← Back
            </Link>
        </div>
    );
}

RecycleBin.layout = securityLayout;
