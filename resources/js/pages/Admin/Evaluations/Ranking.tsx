import type { ReactNode } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import { useState } from 'react';
import { QUIET } from '@/cms-glass/buttons';
import GlassDate from '@/cms-glass/GlassDate';
import { SaveAction } from '@/components/Admin/RowActions';
import AdminLayout from '@/components/Layout/AdminLayout';
import adminRoutes from '@/routes/admin';

const INPUT =
    'rounded-lg border border-white/8 bg-white/4 px-2 py-1.5 text-sm text-white outline-none focus:border-violet-500/50';
const CARD = 'rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-4';

interface Row {
    department_id: number;
    name: string;
    score: string | null;
    note: string | null;
    tie_order: number | null;
    rank: number | null;
    tied: boolean;
    tasks_due: number;
    tasks_done: number;
    average_evaluation: number | null;
}

const routes = adminRoutes.evaluations.ranking;

function DepartmentRow({
    row,
    period,
    canSettle,
}: {
    row: Row;
    period: string;
    canSettle: boolean;
}) {
    const [score, setScore] = useState(row.score ?? '');
    const [note, setNote] = useState(row.note ?? '');

    return (
        <li className={`${CARD} flex flex-wrap items-center gap-3`}>
            <span className="w-10 text-xl font-bold text-white">
                {row.rank ?? '–'}
            </span>
            <span className="flex-1">
                <strong className="text-white">{row.name}</strong>
                <span className="block text-xs text-zinc-500">
                    Tasks due this month finished: {row.tasks_done} of{' '}
                    {row.tasks_due} · average evaluation:{' '}
                    {row.average_evaluation ?? '—'}
                </span>
            </span>
            <input
                aria-label={`Score for ${row.name}`}
                type="number"
                min={0}
                max={10}
                step="0.1"
                value={score}
                onChange={(e) => setScore(e.target.value)}
                className={`${INPUT} w-20`}
            />
            <input
                aria-label={`Note for ${row.name}`}
                placeholder="Why"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className={`${INPUT} w-48`}
            />
            <SaveAction
                label="Save"
                type="button"
                onClick={() =>
                    router.post(
                        routes.score.url(),
                        {
                            department_id: row.department_id,
                            period,
                            score,
                            note,
                        },
                        { preserveScroll: true },
                    )
                }
                disabled={score === ''}
            />
            {row.tied && !canSettle && (
                <span className="w-full text-right text-xs text-amber-300">
                    Tied: a Super Admin decides which comes first.
                </span>
            )}
            {row.tied && canSettle && (
                <label className="w-full text-right text-xs text-amber-300">
                    Tie: give this one a place (1 comes first)
                    <input
                        type="number"
                        min={1}
                        defaultValue={row.tie_order ?? ''}
                        onBlur={(e) =>
                            e.target.value &&
                            router.post(
                                routes.tie.url(),
                                {
                                    department_id: row.department_id,
                                    period,
                                    order: Number(e.target.value),
                                },
                                { preserveScroll: true },
                            )
                        }
                        className={`${INPUT} ml-2 w-16`}
                    />
                </label>
            )}
        </li>
    );
}

export default function Ranking({
    period,
    rows,
    can_settle,
}: {
    period: string;
    rows: Row[];
    can_settle: boolean;
}) {
    const errors = usePage().props.errors as Record<string, string | undefined>;

    return (
        <div className="mx-auto max-w-4xl space-y-4 text-sm text-zinc-300">
            <div className="flex flex-wrap items-end justify-between gap-3">
                <h1 className="text-2xl font-bold text-white">
                    Department ranking
                </h1>
                <GlassDate
                    type="month"
                    aria-label="Month"
                    value={period}
                    onChange={(e) =>
                        e.target.value &&
                        router.get(
                            routes.index.url({
                                query: { period: e.target.value },
                            }),
                        )
                    }
                    className={INPUT}
                />
            </div>
            <p className="text-zinc-400">
                HR gives each department a mark out of 10. Employees do not see
                this page.
            </p>
            {errors.tie && <p className="text-red-400">{errors.tie}</p>}
            <ul className="space-y-2">
                {rows.map((row) => (
                    <DepartmentRow
                        key={`${row.department_id}-${period}-${row.score}`}
                        row={row}
                        period={period}
                        canSettle={can_settle}
                    />
                ))}
            </ul>
            <Link href={adminRoutes.evaluations.index.url()} className={QUIET}>
                ← Evaluations
            </Link>
        </div>
    );
}

Ranking.layout = (page: ReactNode) => (
    <AdminLayout title="Department ranking">{page}</AdminLayout>
);
