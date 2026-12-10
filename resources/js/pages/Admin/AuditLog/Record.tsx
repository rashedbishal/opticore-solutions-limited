import type { ReactNode } from 'react';
import AdminLayout from '@/components/Layout/AdminLayout';

interface Entry {
    id: string;
    at: string;
    who: string;
    action: string;
    reason: string | null;
    changes: { field: string; from: string; to: string }[];
}

export default function Record({
    title,
    entries,
}: {
    title: string;
    entries: Entry[];
}) {
    return (
        <div className="mx-auto max-w-3xl space-y-3 text-sm text-zinc-300">
            <h1 className="text-xl font-bold text-white">
                History of this {title.toLowerCase()}
            </h1>
            <p className="text-zinc-500">
                View only. Passwords and secrets are never shown.
            </p>
            {entries.length === 0 && <p>Nothing recorded yet.</p>}
            <ol className="space-y-3">
                {entries.map((e) => (
                    <li
                        key={e.id}
                        className="rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-4"
                    >
                        <p className="font-bold text-white">
                            {e.at} · {e.who} · {e.action}
                        </p>
                        {e.reason && (
                            <p className="text-amber-300">Why: {e.reason}</p>
                        )}
                        <ul className="mt-1 space-y-0.5 text-xs">
                            {e.changes.map((c) => (
                                <li key={c.field}>
                                    <strong>{c.field}</strong>: {c.from} →{' '}
                                    {c.to}
                                </li>
                            ))}
                        </ul>
                    </li>
                ))}
            </ol>
        </div>
    );
}

Record.layout = (page: ReactNode) => (
    <AdminLayout title="History">{page}</AdminLayout>
);
