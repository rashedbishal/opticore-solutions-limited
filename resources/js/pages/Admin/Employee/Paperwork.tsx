import type { ReactNode } from 'react';
import { Link, router } from '@inertiajs/react';
import { useState } from 'react';
import { QUIET, QUIET_DANGER } from '@/cms-glass/buttons';
import GlassSelect from '@/cms-glass/GlassSelect';
import AdminLayout from '@/components/Layout/AdminLayout';
import { askDelete } from '@/lib/ask';
import adminRoutes from '@/routes/admin';

const INPUT =
    'rounded-lg border border-white/8 bg-white/4 px-3 py-2 text-sm text-white outline-none focus:border-violet-500/50';
const CARD = 'rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-4';
const BUTTON =
    'rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-sm text-zinc-200 disabled:opacity-50';

interface Props {
    templates: { id: number; title: string; body: string }[];
    placeholders: string[];
    employees: { id: number; name: string }[];
    changes: { id: number; employee: string; changes: string[] }[];
}

const routes = adminRoutes.employees.paperwork;

export default function Paperwork({
    templates,
    placeholders,
    employees,
    changes,
}: Props) {
    const [title, setTitle] = useState('');
    const [body, setBody] = useState('');

    return (
        <div className="mx-auto max-w-4xl space-y-4 text-sm text-zinc-300">
            <h1 className="text-2xl font-bold text-white">
                Letters and change requests
            </h1>

            {changes.length > 0 && (
                <div className={CARD}>
                    <h2 className="mb-2 text-lg font-bold text-white">
                        Waiting for HR
                    </h2>
                    {changes.map((c) => (
                        <div
                            key={c.id}
                            className="flex flex-wrap items-center gap-3 border-t border-white/5 py-2"
                        >
                            <span className="flex-1">
                                <strong>{c.employee}</strong>:{' '}
                                {c.changes.join(' · ')}
                            </span>
                            {[true, false].map((approve) => (
                                <button
                                    key={String(approve)}
                                    type="button"
                                    className={BUTTON}
                                    onClick={() =>
                                        router.post(
                                            routes.changes.decide.url(c.id),
                                            { approve },
                                            { preserveScroll: true },
                                        )
                                    }
                                >
                                    {approve ? 'Approve' : 'Reject'}
                                </button>
                            ))}
                        </div>
                    ))}
                </div>
            )}

            <h2 className="text-lg font-bold text-white">Letter templates</h2>
            {templates.map((t) => (
                <div
                    key={t.id}
                    className={`${CARD} flex flex-wrap items-center gap-3`}
                >
                    <strong className="flex-1 text-white">{t.title}</strong>
                    <GlassSelect
                        aria-label={`Make ${t.title} for`}
                        value=""
                        onChange={(e) =>
                            e.target.value &&
                            router.post(
                                routes.templates.generate.url(t.id),
                                { employee_id: Number(e.target.value) },
                                { preserveScroll: true },
                            )
                        }
                        className={INPUT}
                    >
                        <option value="">
                            {employees.length === 0
                                ? 'No employees yet: add one first'
                                : 'Make a letter for…'}
                        </option>
                        {employees.map((e) => (
                            <option key={e.id} value={e.id}>
                                {e.name}
                            </option>
                        ))}
                    </GlassSelect>
                    <button
                        type="button"
                        className={QUIET_DANGER}
                        onClick={async () =>
                            (await askDelete(t.title)) &&
                            router.delete(routes.templates.destroy.url(t.id), {
                                preserveScroll: true,
                            })
                        }
                    >
                        Delete
                    </button>
                </div>
            ))}

            <div className={`${CARD} space-y-2`}>
                <input
                    aria-label="Template title"
                    placeholder="Title (for example: Employment certificate)"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className={`${INPUT} w-full`}
                />
                <textarea
                    aria-label="Template text"
                    rows={8}
                    placeholder="This is to certify that {{name}} works as {{designation}}…"
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    className={`${INPUT} w-full`}
                />
                <p className="text-xs text-zinc-500">
                    You can write:{' '}
                    {placeholders.map((p) => `{{${p}}}`).join(' ')}
                </p>
                <button
                    type="button"
                    className={BUTTON}
                    disabled={!title || !body}
                    onClick={() =>
                        router.post(
                            routes.templates.store.url(),
                            { title, body },
                            {
                                preserveScroll: true,
                                onSuccess: () => {
                                    setTitle('');
                                    setBody('');
                                },
                            },
                        )
                    }
                >
                    Save template
                </button>
            </div>

            <Link href={adminRoutes.employees.index.url()} className={QUIET}>
                ← Employees
            </Link>
        </div>
    );
}

Paperwork.layout = (page: ReactNode) => (
    <AdminLayout title="HR paperwork" showErrors>
        {page}
    </AdminLayout>
);
