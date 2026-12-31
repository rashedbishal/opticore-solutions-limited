import { router } from '@inertiajs/react';
import { useState } from 'react';
import GlassDate from '@/cms-glass/GlassDate';
import GlassSelect from '@/cms-glass/GlassSelect';
import Reveal from '@/components/Admin/Reveal';
import adminRoutes from '@/routes/admin';

const routes = adminRoutes.projects.recovery;

const INPUT =
    'rounded-lg border border-white/8 bg-white/4 px-2 py-1.5 text-sm text-white outline-none focus:border-violet-500/50';
const CARD = 'rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-5';
const BUTTON =
    'rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-sm text-zinc-200 disabled:opacity-50';

export interface RecoveryPlan {
    id: string;
    cause: string;
    new_target_on: string | null;
    extra_cost: string | null;
    extra_hours: string | null;
    status: string;
    written_by: string;
    can_decide: boolean;
    can_apply: boolean;
    can_tick: boolean;
    actions: {
        id: number;
        title: string;
        owner: string | null;
        due_on: string | null;
        done: boolean;
    }[];
}

interface Person {
    id: number;
    name: string;
}

interface Draft {
    title: string;
    owner: string;
    due: string;
}

const LABEL: Record<string, string> = {
    pending: 'Waiting for approval',
    approved: 'Approved, date not applied yet',
    rejected: 'Rejected',
    applied: 'Applied',
};

function Plan({ plan }: { plan: RecoveryPlan }) {
    return (
        <li className="rounded-lg border border-white/8 bg-white/[0.03] p-3 text-sm text-zinc-200">
            <div className="flex flex-wrap items-center gap-2">
                <strong className="text-white">{LABEL[plan.status]}</strong>
                <span className="text-xs text-zinc-400">
                    by {plan.written_by}
                    {plan.new_target_on &&
                        ` · new target ${plan.new_target_on}`}
                    {plan.extra_cost && ` · extra cost ${plan.extra_cost}`}
                    {plan.extra_hours && ` · extra hours ${plan.extra_hours}`}
                </span>
                <span className="ml-auto flex gap-1">
                    {plan.can_decide &&
                        [true, false].map((approve) => (
                            <button
                                key={String(approve)}
                                type="button"
                                className={BUTTON}
                                onClick={() =>
                                    router.post(
                                        routes.decide.url(plan.id),
                                        { approve },
                                        { preserveScroll: true },
                                    )
                                }
                            >
                                {approve ? 'Approve plan' : 'Reject plan'}
                            </button>
                        ))}
                    {plan.can_apply && (
                        <button
                            type="button"
                            className={BUTTON}
                            onClick={() =>
                                router.post(
                                    routes.apply.url(plan.id),
                                    {},
                                    { preserveScroll: true },
                                )
                            }
                        >
                            {plan.new_target_on
                                ? 'Apply new date'
                                : 'Mark as applied'}
                        </button>
                    )}
                </span>
            </div>
            <p className="mt-1 whitespace-pre-line">{plan.cause}</p>
            <ul className="mt-2 space-y-1">
                {plan.actions.map((a) => (
                    <li
                        key={a.id}
                        className="flex flex-wrap items-center gap-2"
                    >
                        <input
                            type="checkbox"
                            checked={a.done}
                            disabled={!plan.can_tick}
                            aria-label={`Done: ${a.title}`}
                            onChange={(e) =>
                                router.post(
                                    routes.tick.url(a.id),
                                    { done: e.target.checked },
                                    { preserveScroll: true },
                                )
                            }
                        />
                        <span className={a.done ? 'line-through' : ''}>
                            {a.title}
                        </span>
                        <span className="text-xs text-zinc-400">
                            {a.owner && `${a.owner}`}
                            {a.due_on && ` · ${a.due_on}`}
                        </span>
                    </li>
                ))}
            </ul>
        </li>
    );
}

export default function RecoveryPanel({
    projectId,
    canWrite,
    plans,
    employees,
}: {
    projectId: string;
    canWrite: boolean;
    plans: RecoveryPlan[];
    employees: Person[];
}) {
    const [open, setOpen] = useState(false);
    const [cause, setCause] = useState('');
    const [target, setTarget] = useState('');
    const [cost, setCost] = useState('');
    const [hours, setHours] = useState('');
    const [rows, setRows] = useState<Draft[]>([
        { title: '', owner: '', due: '' },
    ]);
    const waiting = plans.some(
        (p) => p.status === 'pending' || p.status === 'approved',
    );

    if (plans.length === 0 && !canWrite) {
        return null;
    }

    const patch = (i: number, change: Partial<Draft>) =>
        setRows(rows.map((r, j) => (j === i ? { ...r, ...change } : r)));
    const ready =
        cause.trim() !== '' && rows.some((r) => r.title.trim() !== '');

    return (
        <div className={`${CARD} space-y-3`}>
            <div>
                <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-bold text-white">Recovery plan</h2>
                    {canWrite && !waiting && (
                        <button
                            type="button"
                            className={`${BUTTON} ml-auto`}
                            onClick={() => setOpen(!open)}
                        >
                            {open ? 'Close' : 'Write a recovery plan'}
                        </button>
                    )}
                </div>
                <Reveal open={open && !waiting}>
                    <div className="space-y-2 pt-3">
                        <textarea
                            aria-label="What went wrong, and what is the plan?"
                            className={`${INPUT} w-full`}
                            rows={3}
                            placeholder="What went wrong, and what is the plan?"
                            value={cause}
                            onChange={(e) => setCause(e.target.value)}
                        />
                        <div className="flex flex-wrap gap-2">
                            <label className="flex items-center gap-2 text-sm text-zinc-300">
                                New target date
                                <GlassDate
                                    type="date"
                                    className={INPUT}
                                    value={target}
                                    onChange={(e) => setTarget(e.target.value)}
                                />
                            </label>
                            <input
                                aria-label="Extra cost"
                                type="number"
                                min="0"
                                step="0.01"
                                className={`${INPUT} w-36`}
                                placeholder="Extra cost"
                                value={cost}
                                onChange={(e) => setCost(e.target.value)}
                            />
                            <input
                                aria-label="Extra hours"
                                type="number"
                                min="0"
                                step="0.25"
                                className={`${INPUT} w-36`}
                                placeholder="Extra hours"
                                value={hours}
                                onChange={(e) => setHours(e.target.value)}
                            />
                        </div>
                        {rows.map((r, i) => (
                            <div key={i} className="flex flex-wrap gap-2">
                                <input
                                    aria-label="Action"
                                    className={`${INPUT} min-w-56 flex-1`}
                                    placeholder="Action"
                                    value={r.title}
                                    onChange={(e) =>
                                        patch(i, { title: e.target.value })
                                    }
                                />
                                <GlassSelect
                                    value={r.owner}
                                    aria-label="Owner"
                                    onChange={(e) =>
                                        patch(i, { owner: e.target.value })
                                    }
                                >
                                    <option value="">No owner</option>
                                    {employees.map((p) => (
                                        <option key={p.id} value={p.id}>
                                            {p.name}
                                        </option>
                                    ))}
                                </GlassSelect>
                                <GlassDate
                                    type="date"
                                    className={INPUT}
                                    aria-label="Action due date"
                                    value={r.due}
                                    onChange={(e) =>
                                        patch(i, { due: e.target.value })
                                    }
                                />
                            </div>
                        ))}
                        <div className="flex gap-2">
                            <button
                                type="button"
                                className={BUTTON}
                                onClick={() =>
                                    setRows([
                                        ...rows,
                                        { title: '', owner: '', due: '' },
                                    ])
                                }
                            >
                                Add action
                            </button>
                            <button
                                type="button"
                                className={BUTTON}
                                disabled={!ready}
                                onClick={() =>
                                    router.post(
                                        routes.store.url(projectId),
                                        {
                                            cause,
                                            new_target_on: target || null,
                                            extra_cost: cost || null,
                                            extra_hours: hours || null,
                                            actions: rows
                                                .filter(
                                                    (r) =>
                                                        r.title.trim() !== '',
                                                )
                                                .map((r) => ({
                                                    title: r.title,
                                                    owner_employee_id: r.owner
                                                        ? Number(r.owner)
                                                        : null,
                                                    due_on: r.due || null,
                                                })),
                                        },
                                        {
                                            preserveScroll: true,
                                            onSuccess: () => {
                                                setOpen(false);
                                                setCause('');
                                                setTarget('');
                                                setCost('');
                                                setHours('');
                                                setRows([
                                                    {
                                                        title: '',
                                                        owner: '',
                                                        due: '',
                                                    },
                                                ]);
                                            },
                                        },
                                    )
                                }
                            >
                                Send for approval
                            </button>
                        </div>
                    </div>
                </Reveal>
            </div>
            {plans.length === 0 ? (
                <p className="text-sm text-zinc-400">No recovery plans yet.</p>
            ) : (
                <ul className="space-y-2">
                    {plans.map((p) => (
                        <Plan key={p.id} plan={p} />
                    ))}
                </ul>
            )}
        </div>
    );
}
