import { router } from '@inertiajs/react';
import { useState } from 'react';
import GlassSelect from '@/cms-glass/GlassSelect';
import adminRoutes from '@/routes/admin';

const routes = adminRoutes.projects.allocation;

const INPUT =
    'rounded-lg border border-white/8 bg-white/4 px-2 py-1.5 text-sm text-white outline-none focus:border-violet-500/50';
const CARD = 'rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-5';
const BUTTON =
    'rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-sm text-zinc-200 disabled:opacity-50';

export interface Allocation {
    total: string;
    version: number | null;
    lines: {
        sub_project_id: string;
        mode: string;
        value: string;
        amount: string;
    }[];
    history: string[];
}

interface Row {
    mode: string;
    value: string;
}

/** Shares the order's value between the sub-projects: a percent or a fixed amount each. */
export default function AllocationPanel({
    projectId,
    allocation,
    subProjects,
}: {
    projectId: string;
    allocation: Allocation;
    subProjects: { id: string; name: string }[];
}) {
    const start = (id: string): Row => {
        const line = allocation.lines.find((l) => l.sub_project_id === id);

        return { mode: line?.mode ?? 'percent', value: line?.value ?? '' };
    };
    const [rows, setRows] = useState<Record<string, Row>>(
        Object.fromEntries(subProjects.map((s) => [s.id, start(s.id)])),
    );
    const [reason, setReason] = useState('');
    // a sub-project added after the page opened has no row yet: it starts from its saved share, or empty
    const rowOf = (id: string): Row => rows[id] ?? start(id);
    const total = Number(allocation.total || 0);
    const sum = subProjects.reduce((carry, s) => {
        const r = rowOf(s.id);
        const v = Number(r?.value || 0);

        return carry + (r?.mode === 'percent' ? (total * v) / 100 : v);
    }, 0);
    const matches = Math.abs(total - sum) <= 0.05;

    if (subProjects.length === 0 || total === 0) {
        return null;
    }

    return (
        <div className={`${CARD} space-y-3`}>
            <h2 className="font-bold text-white">
                Revenue shares{' '}
                <span className="text-xs font-normal text-zinc-400">
                    order total {allocation.total}
                    {allocation.version
                        ? ` · version ${allocation.version}`
                        : ' · not shared yet'}
                </span>
            </h2>
            {subProjects.map((s) => (
                <div
                    key={s.id}
                    className="flex flex-wrap items-center gap-2 text-sm text-zinc-200"
                >
                    <span className="min-w-40 flex-1">{s.name}</span>
                    <GlassSelect
                        aria-label={`Kind of share for ${s.name}`}
                        value={rowOf(s.id).mode}
                        onChange={(e) =>
                            setRows({
                                ...rows,
                                [s.id]: {
                                    ...rowOf(s.id),
                                    mode: e.target.value,
                                },
                            })
                        }
                        className={INPUT}
                    >
                        <option value="percent">Percent</option>
                        <option value="amount">Fixed amount</option>
                    </GlassSelect>
                    <input
                        type="number"
                        min="0"
                        step="0.01"
                        aria-label={`Share for ${s.name}`}
                        value={rowOf(s.id).value}
                        onChange={(e) =>
                            setRows({
                                ...rows,
                                [s.id]: {
                                    ...rowOf(s.id),
                                    value: e.target.value,
                                },
                            })
                        }
                        className={`${INPUT} w-28`}
                    />
                </div>
            ))}
            <p
                className={`text-xs ${matches ? 'text-emerald-300' : 'text-amber-300'}`}
            >
                Shares add up to {sum.toFixed(2)} of {allocation.total}
                {matches
                    ? '. They match.'
                    : '. They must match before you can save.'}
            </p>
            <div className="flex flex-wrap items-center gap-2">
                {allocation.version !== null && (
                    <input
                        aria-label="Why are the shares changing?"
                        className={`${INPUT} min-w-56`}
                        placeholder="Why are the shares changing?"
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                    />
                )}
                <button
                    type="button"
                    className={BUTTON}
                    disabled={
                        !matches ||
                        (allocation.version !== null && reason.trim() === '')
                    }
                    onClick={() =>
                        router.put(
                            routes.save.url(projectId),
                            {
                                reason: reason || null,
                                lines: subProjects
                                    .filter((s) => rowOf(s.id).value !== '')
                                    .map((s) => ({
                                        sub_project_id: s.id,
                                        mode: rowOf(s.id).mode,
                                        value: rowOf(s.id).value,
                                    })),
                            },
                            {
                                preserveScroll: true,
                                onSuccess: () => setReason(''),
                            },
                        )
                    }
                >
                    Save as a new version
                </button>
            </div>
            {allocation.history.length > 0 && (
                <ul className="text-xs text-zinc-400">
                    {allocation.history.map((h) => (
                        <li key={h}>{h}</li>
                    ))}
                </ul>
            )}
        </div>
    );
}
