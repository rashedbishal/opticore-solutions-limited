import type { ReactNode } from 'react';
import { router } from '@inertiajs/react';
import { useState } from 'react';
import { QUIET_SMALL } from '@/cms-glass/buttons';
import AdminLayout from '@/components/Layout/AdminLayout';
import StatusChip from '@/components/UI/StatusChip';
import { ask } from '@/lib/ask';

interface Request {
    id: number;
    name: string;
    email: string;
    reason: string | null;
    status: string;
    by: string | null;
    note: string | null;
    on: string;
}

function Row({ item }: { item: Request }) {
    const [note, setNote] = useState('');

    return (
        <li className="rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-4">
            <p className="font-bold text-white">
                {item.name} · {item.email} · {item.on}
            </p>
            {item.reason && <p className="mt-1">{item.reason}</p>}
            {item.status === 'pending' ? (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                    <button
                        type="button"
                        className="rounded-lg border border-red-500/40 px-3 py-1.5 text-red-300"
                        onClick={async () =>
                            (await ask(
                                "Remove this client's personal details?",
                                {
                                    detail: 'This cannot be undone. Orders and invoices stay.',
                                    yes: 'Remove details',
                                    danger: true,
                                },
                            )) &&
                            router.post(
                                `/admin/clients/deletion-requests/${item.id}/anonymise`,
                                {},
                                { preserveScroll: true },
                            )
                        }
                    >
                        Remove their details
                    </button>
                    <input
                        aria-label="Why refused"
                        placeholder="Reason, to refuse"
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        className="rounded-lg border border-white/10 bg-transparent px-2 py-1.5"
                    />
                    <button
                        type="button"
                        disabled={!note}
                        className={QUIET_SMALL}
                        onClick={() =>
                            router.post(
                                `/admin/clients/deletion-requests/${item.id}/refuse`,
                                { note },
                                { preserveScroll: true },
                            )
                        }
                    >
                        Refuse
                    </button>
                </div>
            ) : (
                <p className="mt-1 text-zinc-500">
                    <StatusChip status={item.status} /> by {item.by}
                    {item.note && ` · ${item.note}`}
                </p>
            )}
        </li>
    );
}

export default function DeletionRequests({
    requests,
}: {
    requests: Request[];
}) {
    return (
        <div className="mx-auto max-w-3xl space-y-3 text-sm text-zinc-300">
            <h1 className="text-2xl font-bold text-white">
                Data deletion requests
            </h1>

            <p className="text-zinc-400">
                A client asked us to remove their personal data. Removing it
                keeps their orders, invoices and payments, and takes the person
                out of them.
            </p>
            {requests.length === 0 && <p>No requests.</p>}
            <ul className="space-y-3">
                {requests.map((r) => (
                    <Row key={r.id} item={r} />
                ))}
            </ul>
        </div>
    );
}

DeletionRequests.layout = (page: ReactNode) => (
    <AdminLayout title="Data deletion requests">{page}</AdminLayout>
);
