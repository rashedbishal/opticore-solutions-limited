import type { ReactNode } from 'react';
import { Head, router } from '@inertiajs/react';
import StaffLayout from '@/components/Layout/StaffLayout';

interface Props {
    documents: { id: number; title: string; file: string; added: string }[];
    policies: {
        id: number;
        title: string;
        body: string;
        acknowledged: boolean;
    }[];
}

export default function StaffDocuments({ documents, policies }: Props) {
    return (
        <>
            <Head title="My documents" />
            <h1 className="text-3xl font-black">Documents and policies</h1>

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

            <section className="mt-8">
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
                                    className="font-bold text-cyan-500"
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
