import type { ReactNode } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { useState } from 'react';
import { QUIET_SMALL } from '@/cms-glass/buttons';
import StaffLayout from '@/components/Layout/StaffLayout';
import StatusChip from '@/components/UI/StatusChip';

interface Result {
    id: number;
    period: string;
    total: string | null;
    comment: string | null;
    scores: { name: string; weight: number; score: string }[];
    can_appeal: boolean;
    appeal: { status: string; response: string | null } | null;
}

interface Props {
    period: string;
    rollups: { year: string | null; quarters: Record<string, string | null> };
    results: Result[];
    team: { id: number; name: string; status: string | null }[];
    asked?: Asked[];
}

function ResultCard({ result }: { result: Result }) {
    const [reason, setReason] = useState('');
    const errors = usePage().props.errors as Record<string, string | undefined>;

    return (
        <li className="neo-panel rounded-2xl p-5 text-sm">
            <p className="text-lg font-black">
                {result.period}: {result.total}/10
            </p>
            <ul className="mt-2 space-y-1">
                {result.scores.map((s, i) => (
                    <li key={`${s.name}-${i}`}>
                        {s.name}: {s.score}{' '}
                        <span className="text-xs text-theme-muted">
                            (weight {s.weight})
                        </span>
                    </li>
                ))}
            </ul>
            {result.comment && <p className="mt-2 italic">{result.comment}</p>}
            {result.appeal && (
                <p className="mt-2 text-xs text-theme-muted">
                    Your appeal: <StatusChip status={result.appeal.status} />
                    {result.appeal.response && ` — ${result.appeal.response}`}
                </p>
            )}
            {result.can_appeal && (
                <div className="mt-3 space-y-2">
                    <label
                        htmlFor={`appeal-${result.id}`}
                        className="block text-xs font-bold"
                    >
                        Think it is unfair? Tell HR why (one appeal per month)
                    </label>
                    <input
                        id={`appeal-${result.id}`}
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        className="w-full rounded-xl border border-theme bg-theme-surface px-3 py-2"
                    />
                    {errors.appeal && (
                        <p className="text-xs text-red-500">{errors.appeal}</p>
                    )}
                    <button
                        type="button"
                        disabled={!reason}
                        onClick={() =>
                            router.post(
                                `/staff/evaluations/${result.id}/appeal`,
                                { reason },
                                { preserveScroll: true },
                            )
                        }
                        className="rounded-xl border border-theme px-4 py-2 text-xs font-bold disabled:opacity-50"
                    >
                        Send appeal
                    </button>
                </div>
            )}
        </li>
    );
}

interface Asked {
    id: number;
    name: string;
    period: string;
    score: string | null;
    open: boolean;
}

function MarkRow({ item }: { item: Asked }) {
    const [score, setScore] = useState(item.score ?? '');
    const [comment, setComment] = useState('');

    return (
        <li className="flex flex-wrap items-center gap-2">
            <span>
                {item.name} · {item.period}
            </span>
            {item.open ? (
                <>
                    <input
                        aria-label={`Score for ${item.name} out of 10`}
                        type="number"
                        min={0}
                        max={10}
                        step={0.5}
                        value={score}
                        onChange={(e) => setScore(e.target.value)}
                        className="w-20 rounded-lg border border-theme bg-theme-surface px-2 py-1"
                    />
                    <input
                        aria-label="Comment"
                        placeholder="Comment (optional)"
                        value={comment}
                        onChange={(e) => setComment(e.target.value)}
                        className="rounded-lg border border-theme bg-theme-surface px-2 py-1"
                    />
                    <button
                        type="button"
                        disabled={score === ''}
                        onClick={() =>
                            router.post(
                                `/staff/evaluations/markers/${item.id}`,
                                { score, comment: comment || null },
                                { preserveScroll: true },
                            )
                        }
                        className={QUIET_SMALL}
                    >
                        Save
                    </button>
                </>
            ) : (
                <span className="text-theme-muted">published</span>
            )}
        </li>
    );
}

export default function StaffEvaluations({
    period,
    rollups,
    results,
    team,
    asked = [],
}: Props) {
    return (
        <>
            <Head title="My evaluations" />
            <h1 className="text-3xl font-black">My evaluations</h1>

            {/* the wide column: what you mark on the left, your results on the right (when there is anything to mark) */}
            <div
                className={
                    asked.length > 0 || team.length > 0 || rollups.year
                        ? 'portal-split'
                        : ''
                }
            >
                <div>
                    {asked.length > 0 && (
                        <section className="neo-panel mt-6 rounded-2xl p-6">
                            <h2 className="mb-2 text-lg font-bold">
                                You were asked to mark
                            </h2>
                            <ul className="space-y-2 text-sm">
                                {asked.map((a) => (
                                    <MarkRow key={a.id} item={a} />
                                ))}
                            </ul>
                        </section>
                    )}

                    {team.length > 0 && (
                        <section className="neo-panel mt-6 rounded-2xl p-6">
                            <h2 className="mb-2 text-lg font-bold">
                                Score your team for {period}
                            </h2>
                            <ul className="space-y-1 text-sm">
                                {team.map((m) => (
                                    <li key={m.id}>
                                        <Link
                                            href={`/staff/evaluations/team/${m.id}?period=${period}`}
                                            className="font-bold text-cyan-700 dark:text-cyan-400"
                                        >
                                            {m.name}
                                        </Link>{' '}
                                        <span className="text-xs text-theme-muted">
                                            {m.status ?? 'not started'}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        </section>
                    )}

                    {rollups.year && (
                        <p className="neo-panel mt-6 rounded-2xl p-6 text-sm">
                            This year so far: <strong>{rollups.year}/10</strong>
                            {Object.entries(rollups.quarters)
                                .filter(([, v]) => v !== null)
                                .map(([q, v]) => ` · Q${q}: ${v}`)}
                        </p>
                    )}
                </div>

                <section className="mt-8">
                    <h2 className="mb-2 text-lg font-bold">My results</h2>
                    {results.length === 0 ? (
                        <p className="text-sm text-theme-muted">
                            Nothing published yet.
                        </p>
                    ) : (
                        <ul className="space-y-3">
                            {results.map((r) => (
                                <ResultCard key={r.id} result={r} />
                            ))}
                        </ul>
                    )}
                </section>
            </div>
        </>
    );
}

StaffEvaluations.layout = (page: ReactNode) => (
    <StaffLayout>{page}</StaffLayout>
);
