import type { ReactNode } from 'react';
import { Head, router } from '@inertiajs/react';
import { useState } from 'react';
import { QUIET_SMALL } from '@/cms-glass/buttons';
import StaffLayout from '@/components/Layout/StaffLayout';

interface Warning {
    id: number;
    kind: string;
    subject: string;
    details: string;
    issued_on: string;
    response: string | null;
    withdrawn: string | null;
}

function WarningCard({ item }: { item: Warning }) {
    const [response, setResponse] = useState('');

    return (
        <li className="neo-panel rounded-2xl p-5 text-sm">
            <p className="font-bold">
                {item.kind}: {item.subject}
            </p>
            <p className="mt-1 whitespace-pre-line">{item.details}</p>
            <p className="mt-1 text-xs text-theme-muted">{item.issued_on}</p>
            {item.withdrawn && (
                <p className="mt-1 text-emerald-500">
                    Withdrawn: {item.withdrawn}
                </p>
            )}
            {item.response ? (
                <p className="mt-2">Your reply: {item.response}</p>
            ) : (
                <div className="mt-2 flex flex-wrap gap-2">
                    <input
                        aria-label="Your reply"
                        placeholder="Your reply (once)"
                        value={response}
                        onChange={(e) => setResponse(e.target.value)}
                        className="flex-1 rounded-xl border border-theme bg-theme-surface px-3 py-2"
                    />
                    <button
                        type="button"
                        disabled={!response}
                        onClick={() =>
                            router.post(
                                `/staff/records/${item.id}/reply`,
                                { response },
                                { preserveScroll: true },
                            )
                        }
                        className={QUIET_SMALL}
                    >
                        Send
                    </button>
                </div>
            )}
        </li>
    );
}

interface Props {
    records?: Warning[];
    documents: { id: number; title: string; file: string; added: string }[];
    policies: {
        id: number;
        title: string;
        body: string;
        acknowledged: boolean;
    }[];
}

export default function StaffDocuments({
    documents,
    policies,
    records = [],
}: Props) {
    return (
        <>
            <Head title="My documents" />
            <h1 className="text-3xl font-black">Documents and policies</h1>

            {records.length > 0 && (
                <section className="mt-6">
                    <h2 className="mb-2 text-lg font-bold">On your record</h2>
                    <ul className="space-y-3">
                        {records.map((r) => (
                            <WarningCard key={r.id} item={r} />
                        ))}
                    </ul>
                </section>
            )}

            <section className="mt-6">
                <h2 className="mb-2 text-lg font-bold">Policies</h2>
                {policies.length === 0 && (
                    <p className="text-sm text-theme-muted">
                        No policies right now.
                    </p>
                )}
                <ul className="space-y-3">
                    {policies.map((p) => (
                        <li
                            key={p.id}
                            className="neo-panel rounded-2xl p-5 text-sm"
                        >
                            <p className="font-bold">{p.title}</p>
                            <p className="mt-1 whitespace-pre-line">{p.body}</p>
                            {p.acknowledged ? (
                                <p className="mt-2 text-xs text-emerald-500">
                                    You acknowledged this.
                                </p>
                            ) : (
                                <button
                                    type="button"
                                    onClick={() =>
                                        router.post(
                                            `/staff/policies/${p.id}/acknowledge`,
                                            {},
                                            { preserveScroll: true },
                                        )
                                    }
                                    className="mt-3 rounded-xl bg-foreground px-4 py-2 text-xs font-black tracking-widest text-background uppercase"
                                >
                                    I have read and agree
                                </button>
                            )}
                        </li>
                    ))}
                </ul>
            </section>

            <section className="neo-panel mt-8 rounded-2xl p-6">
                <h2 className="mb-2 text-lg font-bold">My documents</h2>
                {documents.length === 0 ? (
                    <p className="text-sm text-theme-muted">
                        Nothing yet. HR adds documents here.
                    </p>
                ) : (
                    <ul className="space-y-1 text-sm">
                        {documents.map((d) => (
                            <li key={d.id}>
                                <a
                                    href={`/staff/documents/${d.id}/download`}
                                    className="font-bold text-cyan-700 dark:text-cyan-400"
                                >
                                    {d.title}
                                </a>{' '}
                                <span className="text-xs text-theme-muted">
                                    {d.file} · {d.added}
                                </span>
                            </li>
                        ))}
                    </ul>
                )}
            </section>
        </>
    );
}

StaffDocuments.layout = (page: ReactNode) => <StaffLayout>{page}</StaffLayout>;
