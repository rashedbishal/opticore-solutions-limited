import type { Winners } from '@/components/Evaluations/WinnersCard';
import type { ReactNode } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import { useState } from 'react';
import { QUIET, QUIET_DANGER } from '@/cms-glass/buttons';
import GlassDate from '@/cms-glass/GlassDate';
import GlassSelect from '@/cms-glass/GlassSelect';
import WinnersCard from '@/components/Evaluations/WinnersCard';
import AdminLayout from '@/components/Layout/AdminLayout';
import { Fold } from '@/components/UI/Fold';
import { askDelete } from '@/lib/ask';
import adminRoutes from '@/routes/admin';

const INPUT =
    'rounded-lg border border-white/8 bg-white/4 px-2 py-1.5 text-sm text-white outline-none focus:border-violet-500/50';
const CARD = 'rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-6';
const BUTTON =
    'rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-sm text-zinc-200 disabled:opacity-50';

interface Row {
    employee_id: number;
    name: string;
    department: string;
    evaluation_id: number | null;
    status: string | null;
    score: string | null;
    appeal: {
        id: number;
        reason: string;
        status: string;
        response: string | null;
    } | null;
    can_score: boolean;
    markers?: {
        id: number;
        name: string;
        weight: number;
        score: string | null;
    }[];
}

interface Props {
    period: string;
    rows: Row[];
    criteria: {
        id: number;
        department_id: number | null;
        name: string;
        weight: number;
        is_active: boolean;
        source?: string;
    }[];
    sources?: Record<string, string>;
    departments: { id: number; name: string }[];
    winners?: Winners;
}

const routes = adminRoutes.evaluations;

function AppealBox({ appeal }: { appeal: NonNullable<Row['appeal']> }) {
    const [response, setResponse] = useState('');

    return (
        <div className="mt-1 text-xs text-amber-300">
            Appeal: {appeal.reason}
            {appeal.status === 'resolved' ? (
                <span className="text-zinc-400">
                    {' '}
                    — answered: {appeal.response}
                </span>
            ) : (
                <span className="ml-2 inline-flex flex-wrap items-center gap-2">
                    <input
                        aria-label="Answer to the appeal"
                        value={response}
                        onChange={(e) => setResponse(e.target.value)}
                        className={`${INPUT} w-64`}
                    />
                    {[false, true].map((reopen) => (
                        <button
                            key={String(reopen)}
                            type="button"
                            disabled={!response}
                            className={BUTTON}
                            onClick={() =>
                                router.post(
                                    routes.appeals.resolve.url(appeal.id),
                                    { response, reopen },
                                    { preserveScroll: true },
                                )
                            }
                        >
                            {reopen
                                ? 'Answer and reopen for re-scoring'
                                : 'Answer, result stands'}
                        </button>
                    ))}
                </span>
            )}
        </div>
    );
}

function Markers({
    row,
    period,
    people,
}: {
    row: {
        employee_id: number;
        status?: string | null;
        markers?: {
            id: number;
            name: string;
            weight: number;
            score: string | null;
        }[];
    };
    period: string;
    people: { employee_id: number; name: string }[];
}) {
    const [who, setWho] = useState('');
    const [share, setShare] = useState('20');
    const open = row.status !== 'published';
    const markers = row.markers ?? [];

    if (!open && markers.length === 0) {
        return null;
    }

    return (
        <Fold
            className="text-xs text-zinc-400"
            summary={<>Other markers ({markers.length})</>}
            summaryClassName="cursor-pointer"
        >
            {markers.map((m) => (
                <p key={m.id}>
                    {m.name}: {m.weight}% ·{' '}
                    {m.score === null ? 'not scored yet' : `${m.score}/10`}
                    {open && (
                        <button
                            type="button"
                            className={`${QUIET_DANGER} ml-2`}
                            onClick={async () =>
                                (await askDelete(m.name, 'Remove')) &&
                                router.delete(
                                    `/admin/evaluations/markers/${m.id}`,
                                    { preserveScroll: true },
                                )
                            }
                        >
                            Remove
                        </button>
                    )}
                </p>
            ))}
            {open && (
                <div className="mt-1 flex flex-wrap items-center gap-1">
                    <GlassSelect
                        aria-label="Who else marks"
                        value={who}
                        onChange={(e) => setWho(e.target.value)}
                        className={INPUT}
                    >
                        <option value="">Add someone…</option>
                        {people
                            .filter((p) => p.employee_id !== row.employee_id)
                            .map((p) => (
                                <option
                                    key={p.employee_id}
                                    value={p.employee_id}
                                >
                                    {p.name}
                                </option>
                            ))}
                    </GlassSelect>
                    <input
                        aria-label="Share in percent"
                        type="number"
                        min={1}
                        max={90}
                        value={share}
                        onChange={(e) => setShare(e.target.value)}
                        className={`${INPUT} w-16`}
                    />
                    %
                    <button
                        type="button"
                        className={BUTTON}
                        disabled={!who}
                        onClick={() =>
                            router.post(
                                `/admin/evaluations/employees/${row.employee_id}/markers`,
                                {
                                    period,
                                    marker_employee_id: who,
                                    weight: share,
                                },
                                {
                                    preserveScroll: true,
                                    onSuccess: () => setWho(''),
                                },
                            )
                        }
                    >
                        Add
                    </button>
                </div>
            )}
        </Fold>
    );
}

export default function EvaluationsIndex({
    period,
    rows,
    criteria,
    departments,
    sources = {},
    winners,
}: Props) {
    const [source, setSource] = useState('manual');
    const [name, setName] = useState('');
    const [weight, setWeight] = useState('1');
    const [dept, setDept] = useState('');

    return (
        <div className="mx-auto max-w-5xl space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-3">
                <h1 className="text-2xl font-bold text-white">Evaluations</h1>
                <Link
                    href={routes.ranking.index.url()}
                    className={`${QUIET} ml-auto`}
                >
                    Department ranking →
                </Link>
                <label className="text-sm text-zinc-300">
                    Month
                    <GlassDate
                        type="month"
                        value={period}
                        onChange={(e) =>
                            e.target.value &&
                            router.get(
                                routes.index.url({
                                    query: { period: e.target.value },
                                }),
                            )
                        }
                        className={`${INPUT} ml-2`}
                    />
                </label>
            </div>

            {winners && (
                <WinnersCard winners={winners} departments={departments} />
            )}

            {Object.values(usePage().props.errors).map((message) => (
                <p key={String(message)} className="text-sm text-red-400">
                    {String(message)}
                </p>
            ))}

            <div className={CARD}>
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm text-zinc-300">
                        <thead className="text-xs text-zinc-500">
                            <tr>
                                <th className="py-2">Employee</th>
                                <th>Department</th>
                                <th>Status</th>
                                <th>Score</th>
                                <th />
                            </tr>
                        </thead>
                        <tbody>
                            {rows.map((r) => (
                                <tr
                                    key={r.employee_id}
                                    className="border-t border-white/5 align-top"
                                >
                                    <td className="py-2">
                                        {r.name}
                                        {r.appeal && (
                                            <AppealBox appeal={r.appeal} />
                                        )}
                                        <Markers
                                            row={r}
                                            period={period}
                                            people={rows}
                                        />
                                    </td>
                                    <td>{r.department}</td>
                                    <td>{r.status ?? 'not started'}</td>
                                    <td>{r.score ? `${r.score}/10` : '—'}</td>
                                    <td className="space-x-2 whitespace-nowrap">
                                        {r.can_score &&
                                            r.status !== 'published' && (
                                                <Link
                                                    href={routes.score.url(
                                                        {
                                                            employee:
                                                                r.employee_id,
                                                        },
                                                        { query: { period } },
                                                    )}
                                                    className="text-cyan-300"
                                                >
                                                    Score
                                                </Link>
                                            )}
                                        {r.status === 'submitted' &&
                                            r.evaluation_id && (
                                                <button
                                                    type="button"
                                                    className={BUTTON}
                                                    onClick={() =>
                                                        router.post(
                                                            routes.publish.url(
                                                                r.evaluation_id!,
                                                            ),
                                                            {},
                                                            {
                                                                preserveScroll: true,
                                                            },
                                                        )
                                                    }
                                                >
                                                    Publish
                                                </button>
                                            )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            <div className={CARD}>
                <h2 className="mb-1 text-lg font-bold text-white">Criteria</h2>
                <p className="mb-3 text-sm text-zinc-400">
                    What each department is scored on, with a weight. A
                    criterion with no department applies to everyone. Scores are
                    0 to 10; the result is the weighted average.
                </p>
                <ul className="space-y-1 text-sm text-zinc-300">
                    {criteria.map((c) => (
                        <li key={c.id} className="flex items-center gap-3">
                            <span className="flex-1">
                                {c.name}{' '}
                                <span className="text-xs text-zinc-500">
                                    weight {c.weight} ·{' '}
                                    {departments.find(
                                        (d) => d.id === c.department_id,
                                    )?.name ?? 'everyone'}
                                </span>
                            </span>
                            <label className="flex items-center gap-1 text-xs">
                                <input
                                    type="checkbox"
                                    checked={c.is_active}
                                    onChange={(e) =>
                                        router.put(
                                            routes.criteria.update.url(c.id),
                                            { is_active: e.target.checked },
                                            { preserveScroll: true },
                                        )
                                    }
                                />
                                Active
                            </label>
                        </li>
                    ))}
                </ul>
                <div className="mt-3 flex flex-wrap gap-2">
                    <input
                        aria-label="Criterion name"
                        placeholder="New criterion"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className={INPUT}
                    />
                    <input
                        aria-label="Weight"
                        type="number"
                        min={1}
                        value={weight}
                        onChange={(e) => setWeight(e.target.value)}
                        className={`${INPUT} w-20`}
                    />
                    <GlassSelect
                        aria-label="Department"
                        value={dept}
                        onChange={(e) => setDept(e.target.value)}
                        className={INPUT}
                    >
                        <option value="">Everyone</option>
                        {departments.map((d) => (
                            <option key={d.id} value={d.id}>
                                {d.name}
                            </option>
                        ))}
                    </GlassSelect>
                    <GlassSelect
                        aria-label="How it is scored"
                        value={source}
                        onChange={(e) => setSource(e.target.value)}
                        className={INPUT}
                    >
                        {Object.entries(sources).map(([key, label]) => (
                            <option key={key} value={key}>
                                {label}
                            </option>
                        ))}
                    </GlassSelect>
                    <button
                        type="button"
                        disabled={!name}
                        className={BUTTON}
                        onClick={() =>
                            router.post(
                                routes.criteria.store.url(),
                                {
                                    name,
                                    weight,
                                    department_id: dept || null,
                                    source,
                                },
                                {
                                    preserveScroll: true,
                                    onSuccess: () => setName(''),
                                },
                            )
                        }
                    >
                        Add criterion
                    </button>
                </div>
            </div>
        </div>
    );
}

EvaluationsIndex.layout = (page: ReactNode) => (
    <AdminLayout title="Evaluations">{page}</AdminLayout>
);
