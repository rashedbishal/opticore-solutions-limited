import type { FormEventHandler, ReactNode } from 'react';
import { Link, router, useForm } from '@inertiajs/react';
import { useState } from 'react';
import GlassSelect from '@/cms-glass/GlassSelect';
import { SaveAction } from '@/components/Admin/RowActions';
import AdminLayout from '@/components/Layout/AdminLayout';
import StatusChip from '@/components/UI/StatusChip';
import { askDelete } from '@/lib/ask';
import adminRoutes from '@/routes/admin';

const INPUT =
    'block w-full rounded-lg border border-white/8 bg-white/4 px-3 py-2 text-sm text-white outline-none focus:border-violet-500/50';
const LABEL =
    'mb-1 block font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/70 uppercase';
const CARD = 'rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-6';
const BUTTON =
    'rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2 text-sm text-zinc-200';

interface Status {
    id: number;
    name: string;
    is_finished: boolean;
}

interface Props {
    projects: {
        id: string;
        reference: string;
        name: string;
        order: string;
        status: string;
        pm: string | null;
        progress: number;
        due_on: string | null;
        risk?: { score: number; level: string; reasons: string[] };
    }[];
    orders: { id: string; reference: string }[];
    employees: { id: number; name: string }[];
    statuses: Status[];
}

function StatusRow({ status }: { status: Status }) {
    const [name, setName] = useState(status.name);
    const [finished, setFinished] = useState(status.is_finished);
    const routes = adminRoutes.projects.statuses;

    return (
        <li className="flex flex-wrap items-center gap-2">
            <input
                aria-label="Status name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={`${INPUT} max-w-xs`}
            />
            <label className="flex items-center gap-2 text-sm text-zinc-400">
                <input
                    type="checkbox"
                    checked={finished}
                    onChange={(e) => setFinished(e.target.checked)}
                />
                Counts as finished
            </label>
            <SaveAction
                label="Save"
                type="button"
                onClick={() =>
                    router.put(
                        routes.update.url(status.id),
                        { name, is_finished: finished },
                        { preserveScroll: true },
                    )
                }
            />
            <button
                type="button"
                className={BUTTON}
                onClick={async () =>
                    (await askDelete(status.name, 'Remove')) &&
                    router.delete(routes.destroy.url(status.id), {
                        preserveScroll: true,
                    })
                }
            >
                Remove
            </button>
        </li>
    );
}

export default function ProjectIndex({
    projects,
    orders,
    employees,
    statuses,
}: Props) {
    const form = useForm({
        service_order_id: '',
        name: '',
        pm_employee_id: '',
    });
    const [newStatus, setNewStatus] = useState('');
    const errors = form.errors as Record<string, string | undefined>;

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        form.post(adminRoutes.projects.store.url());
    };

    return (
        <div className="mx-auto max-w-5xl space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2">
                <h1 className="text-2xl font-bold text-white">Projects</h1>
                <Link
                    href={adminRoutes.projects.templates.index.url()}
                    className="text-sm text-cyan-300"
                >
                    Work templates →
                </Link>
                <Link
                    href="/admin/projects/workload"
                    className="text-sm text-cyan-300"
                >
                    Workload →
                </Link>
            </div>

            <div className={CARD}>
                {projects.length === 0 ? (
                    <p className="text-sm text-zinc-400">No projects yet.</p>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm text-zinc-300">
                            <thead>
                                <tr className="font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/70 uppercase">
                                    <th className="py-2">Project</th>
                                    <th>Order</th>
                                    <th>Status</th>
                                    <th>Project manager</th>
                                    <th>Done</th>
                                    <th>Due</th>
                                </tr>
                            </thead>
                            <tbody>
                                {projects.map((p) => (
                                    <tr
                                        key={p.id}
                                        className="border-t border-white/5"
                                    >
                                        <td className="min-w-56 py-2">
                                            <Link
                                                href={adminRoutes.projects.show.url(
                                                    p.id,
                                                )}
                                                className="font-bold text-cyan-300"
                                            >
                                                {p.reference}
                                            </Link>{' '}
                                            {p.name}
                                        </td>
                                        <td className="whitespace-nowrap">
                                            {p.order}
                                        </td>
                                        <td>
                                            <StatusChip status={p.status} />
                                        </td>
                                        <td>{p.pm ?? '—'}</td>
                                        <td>
                                            {p.progress}%
                                            {p.risk &&
                                                p.risk.level !== 'low' && (
                                                    <span
                                                        title={p.risk.reasons.join(
                                                            ', ',
                                                        )}
                                                        className={`block min-w-40 text-xs ${p.risk.level === 'high' ? 'text-red-400' : 'text-amber-300'}`}
                                                    >
                                                        {p.risk.level} risk:{' '}
                                                        {p.risk.reasons.join(
                                                            ', ',
                                                        )}
                                                    </span>
                                                )}
                                        </td>
                                        <td className="whitespace-nowrap">
                                            {p.due_on ?? '—'}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            <form onSubmit={submit} className={`${CARD} space-y-4`}>
                <h2 className="text-lg font-bold text-white">
                    Start a project from an order
                </h2>
                {orders.length === 0 ? (
                    <p className="text-sm text-zinc-400">
                        Every order already has a project.
                    </p>
                ) : (
                    <div className="grid gap-4 sm:grid-cols-3">
                        <div>
                            <label htmlFor="order" className={LABEL}>
                                Order
                            </label>
                            <GlassSelect
                                id="order"
                                value={form.data.service_order_id}
                                onChange={(e) =>
                                    form.setData(
                                        'service_order_id',
                                        e.target.value,
                                    )
                                }
                                className={INPUT}
                            >
                                <option value="">Choose…</option>
                                {orders.map((o) => (
                                    <option key={o.id} value={o.id}>
                                        {o.reference}
                                    </option>
                                ))}
                            </GlassSelect>
                        </div>
                        <div>
                            <label htmlFor="name" className={LABEL}>
                                Name (optional)
                            </label>
                            <input
                                id="name"
                                value={form.data.name}
                                onChange={(e) =>
                                    form.setData('name', e.target.value)
                                }
                                className={INPUT}
                            />
                        </div>
                        <div>
                            <label htmlFor="pm" className={LABEL}>
                                Project manager
                            </label>
                            <GlassSelect
                                id="pm"
                                value={form.data.pm_employee_id}
                                onChange={(e) =>
                                    form.setData(
                                        'pm_employee_id',
                                        e.target.value,
                                    )
                                }
                                className={INPUT}
                            >
                                <option value="">Not set</option>
                                {employees.map((e) => (
                                    <option key={e.id} value={e.id}>
                                        {e.name}
                                    </option>
                                ))}
                            </GlassSelect>
                        </div>
                    </div>
                )}
                {errors.order && (
                    <p className="text-xs text-red-400">{errors.order}</p>
                )}
                <button
                    type="submit"
                    className="inline-flex min-h-11 items-center justify-center rounded-xl border border-violet-500/30 bg-violet-500/10 px-4 text-sm font-semibold text-violet-300 disabled:cursor-not-allowed disabled:opacity-50"
                    disabled={form.processing || !form.data.service_order_id}
                >
                    Create project
                </button>
            </form>

            <div className={CARD}>
                <h2 className="mb-1 text-lg font-bold text-white">Statuses</h2>
                <p className="mb-3 text-sm text-zinc-400">
                    Used for projects and tasks. The first one is the starting
                    status. Tick the ones that mean the work is finished.
                </p>
                <ul className="space-y-2">
                    {statuses.map((s) => (
                        <StatusRow key={`${s.id}-${s.name}`} status={s} />
                    ))}
                </ul>
                <div className="mt-3 flex gap-2">
                    <input
                        aria-label="New status"
                        value={newStatus}
                        onChange={(e) => setNewStatus(e.target.value)}
                        className={`${INPUT} max-w-xs`}
                    />
                    <button
                        type="button"
                        className={BUTTON}
                        onClick={() =>
                            router.post(
                                adminRoutes.projects.statuses.store.url(),
                                { name: newStatus },
                                {
                                    preserveScroll: true,
                                    onSuccess: () => setNewStatus(''),
                                },
                            )
                        }
                    >
                        Add status
                    </button>
                </div>
            </div>
        </div>
    );
}

ProjectIndex.layout = (page: ReactNode) => (
    <AdminLayout title="Projects">{page}</AdminLayout>
);
