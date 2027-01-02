import type { Paging } from '@/components/Admin/PageLinks';
import type { ReactNode } from 'react';
import { Link, router } from '@inertiajs/react';
import { useState } from 'react';
import { QUIET, QUIET_DANGER, QUIET_SMALL } from '@/cms-glass/buttons';
import GlassSelect from '@/cms-glass/GlassSelect';
import PageLinks from '@/components/Admin/PageLinks';
import AdminLayout from '@/components/Layout/AdminLayout';
import { askDelete } from '@/lib/ask';
import adminRoutes from '@/routes/admin';

const INPUT =
    'rounded-lg border border-white/8 bg-white/4 px-2 py-1.5 text-sm text-white outline-none focus:border-violet-500/50';
const CARD = 'rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-6';
const BUTTON =
    'rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-sm text-zinc-200 disabled:opacity-50';

interface Props {
    employees: { id: number; name: string }[];
    documents: {
        id: number;
        employee: string;
        title: string;
        file: string;
        can_open: boolean;
        can_remove: boolean;
    }[];
    paging: Paging;
    policies: {
        id: number;
        title: string;
        body: string;
        is_active: boolean;
        acknowledged: number;
        missing: string[];
    }[];
}

const routes = adminRoutes.employees.documents;

export default function Documents({
    employees,
    documents,
    paging,
    policies,
}: Props) {
    const [employee, setEmployee] = useState('');
    const [title, setTitle] = useState('');
    const [file, setFile] = useState<File | null>(null);
    // (a new key empties the file box once a document was saved)
    const [fileKey, setFileKey] = useState(0);
    const [pTitle, setPTitle] = useState('');
    const [pBody, setPBody] = useState('');
    // the policy being edited, with its own copy of the words
    const [editing, setEditing] = useState<number | null>(null);
    const [eTitle, setETitle] = useState('');
    const [eBody, setEBody] = useState('');
    const [again, setAgain] = useState(false);

    return (
        <div className="mx-auto max-w-4xl space-y-6">
            <h1 className="text-2xl font-bold text-white">
                Staff documents and policies
            </h1>

            <div className={CARD}>
                <h2 className="mb-2 text-lg font-bold text-white">Documents</h2>
                <ul className="mb-3 space-y-1 text-sm text-zinc-300">
                    {documents.map((d) => (
                        <li key={d.id} className="flex items-center gap-3">
                            <span className="min-w-0 flex-1 wrap-anywhere">
                                {d.employee}: {d.title}{' '}
                                {d.can_open ? (
                                    <a
                                        href={routes.download.url(d.id)}
                                        className="text-cyan-300"
                                    >
                                        {d.file}
                                    </a>
                                ) : (
                                    <span className="text-theme-muted">
                                        {d.file} (shows a salary: needs Payroll
                                        access)
                                    </span>
                                )}
                            </span>
                            {d.can_remove && (
                                <button
                                    type="button"
                                    className={QUIET_DANGER}
                                    onClick={async () =>
                                        (await askDelete(d.title, 'Remove')) &&
                                        router.delete(
                                            routes.destroy.url(d.id),
                                            {
                                                preserveScroll: true,
                                            },
                                        )
                                    }
                                >
                                    Remove
                                </button>
                            )}
                        </li>
                    ))}
                </ul>
                <div className="mb-3">
                    <PageLinks paging={paging} noun="documents" />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <GlassSelect
                        aria-label="Employee"
                        value={employee}
                        onChange={(e) => setEmployee(e.target.value)}
                        className={INPUT}
                    >
                        <option value="">Employee…</option>
                        {employees.map((e) => (
                            <option key={e.id} value={e.id}>
                                {e.name}
                            </option>
                        ))}
                    </GlassSelect>
                    <input
                        aria-label="Document title"
                        placeholder="Title (for example Contract)"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        className={INPUT}
                    />
                    <input
                        key={fileKey}
                        type="file"
                        aria-label="File"
                        onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                        className="text-sm text-zinc-300"
                    />
                    <button
                        type="button"
                        className={BUTTON}
                        disabled={!employee || !title || !file}
                        onClick={() =>
                            router.post(
                                routes.store.url(Number(employee)),
                                { title, file },
                                {
                                    forceFormData: true,
                                    preserveScroll: true,
                                    onSuccess: () => {
                                        setTitle('');
                                        setFile(null);
                                        setFileKey((k) => k + 1);
                                    },
                                },
                            )
                        }
                    >
                        Upload
                    </button>
                </div>
            </div>

            <div className={CARD}>
                <h2 className="mb-2 text-lg font-bold text-white">
                    Policies to acknowledge
                </h2>
                <ul className="mb-3 space-y-2 text-sm text-zinc-300">
                    {policies.map((p) => (
                        <li key={p.id}>
                            <strong>{p.title}</strong>{' '}
                            <span className="text-xs text-zinc-500">
                                {p.is_active ? 'active' : 'switched off'} ·{' '}
                                {p.acknowledged} acknowledged
                            </span>
                            <button
                                type="button"
                                className={`${QUIET_SMALL} ml-3`}
                                onClick={() =>
                                    router.post(
                                        routes.policies.toggle.url(p.id),
                                        {},
                                        { preserveScroll: true },
                                    )
                                }
                            >
                                {p.is_active ? 'Switch off' : 'Switch on'}
                            </button>
                            <button
                                type="button"
                                className={`${QUIET_SMALL} ml-2`}
                                onClick={() => {
                                    setEditing(p.id);
                                    setETitle(p.title);
                                    setEBody(p.body);
                                    setAgain(false);
                                }}
                            >
                                Edit
                            </button>
                            <button
                                type="button"
                                className={`${QUIET_DANGER} ml-2`}
                                onClick={async () =>
                                    (await askDelete(
                                        `${p.title} (${p.acknowledged} acknowledged; the acknowledgements are deleted with it)`,
                                        'Delete',
                                    )) &&
                                    router.delete(
                                        routes.policies.destroy.url(p.id),
                                        { preserveScroll: true },
                                    )
                                }
                            >
                                Delete
                            </button>
                            {editing === p.id && (
                                <div className="mt-2 space-y-2">
                                    <input
                                        aria-label="Policy title"
                                        value={eTitle}
                                        onChange={(e) =>
                                            setETitle(e.target.value)
                                        }
                                        className={`${INPUT} w-full`}
                                    />
                                    <textarea
                                        aria-label="Policy text"
                                        rows={5}
                                        value={eBody}
                                        onChange={(e) =>
                                            setEBody(e.target.value)
                                        }
                                        className={`${INPUT} w-full`}
                                    />
                                    <label className="flex items-center gap-2 text-xs">
                                        <input
                                            type="checkbox"
                                            checked={again}
                                            onChange={(e) =>
                                                setAgain(e.target.checked)
                                            }
                                        />
                                        Employees must acknowledge again (leave
                                        off for a typo fix)
                                    </label>
                                    <button
                                        type="button"
                                        className={BUTTON}
                                        disabled={!eTitle || !eBody}
                                        onClick={() =>
                                            router.put(
                                                routes.policies.update.url(
                                                    p.id,
                                                ),
                                                {
                                                    title: eTitle,
                                                    body: eBody,
                                                    acknowledge_again: again,
                                                },
                                                {
                                                    preserveScroll: true,
                                                    onSuccess: () =>
                                                        setEditing(null),
                                                },
                                            )
                                        }
                                    >
                                        Save policy
                                    </button>
                                    <button
                                        type="button"
                                        className={`${QUIET_SMALL} ml-2`}
                                        onClick={() => setEditing(null)}
                                    >
                                        Cancel
                                    </button>
                                </div>
                            )}
                            {p.missing.length > 0 && (
                                <p className="text-xs text-amber-300">
                                    Not yet: {p.missing.join(', ')}
                                </p>
                            )}
                        </li>
                    ))}
                </ul>
                <div className="space-y-2">
                    <input
                        aria-label="Policy title"
                        placeholder="Policy title"
                        value={pTitle}
                        onChange={(e) => setPTitle(e.target.value)}
                        className={`${INPUT} w-full`}
                    />
                    <textarea
                        aria-label="Policy text"
                        rows={4}
                        placeholder="Policy text"
                        value={pBody}
                        onChange={(e) => setPBody(e.target.value)}
                        className={`${INPUT} w-full`}
                    />
                    <button
                        type="button"
                        className={BUTTON}
                        disabled={!pTitle || !pBody}
                        onClick={() =>
                            router.post(
                                routes.policies.store.url(),
                                { title: pTitle, body: pBody },
                                {
                                    preserveScroll: true,
                                    onSuccess: () => {
                                        setPTitle('');
                                        setPBody('');
                                    },
                                },
                            )
                        }
                    >
                        Publish policy
                    </button>
                </div>
            </div>

            <Link href={adminRoutes.employees.index.url()} className={QUIET}>
                ← Employees
            </Link>
        </div>
    );
}

Documents.layout = (page: ReactNode) => (
    <AdminLayout title="Staff documents" showErrors>
        {page}
    </AdminLayout>
);
