import type { ReactNode } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import { useState } from 'react';
import { QUIET } from '@/cms-glass/buttons';
import GlassDate from '@/cms-glass/GlassDate';
import GlassSelect from '@/cms-glass/GlassSelect';
import AdminLayout from '@/components/Layout/AdminLayout';

interface Row {
    name: string;
    income: string;
    cost: string;
    profit: string;
}

interface Project {
    id: string;
    name: string;
    split: Record<string, number>;
}

const VIEWS = {
    service: 'Service',
    client: 'Client',
    manager: 'Project manager',
    month: 'Month',
    department: 'Department',
} as const;

const FIELD =
    'rounded-lg border border-white/8 bg-[#060c1a] px-3 py-1.5 text-sm text-white';
const CARD = 'rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-5';

function SplitForm({
    projects,
    departments,
}: {
    projects: Project[];
    departments: { id: number; name: string }[];
}) {
    const [id, setId] = useState('');
    const [split, setSplit] = useState<Record<string, string>>({});
    const errors = usePage().props.errors as Record<string, string>;
    const total = Object.values(split).reduce((a, b) => a + Number(b || 0), 0);

    const pick = (next: string) => {
        setId(next);
        const found = projects.find((p) => p.id === next);
        setSplit(
            Object.fromEntries(
                Object.entries(found?.split ?? {}).map(([k, v]) => [
                    k,
                    String(v),
                ]),
            ),
        );
    };

    return (
        <div className={`${CARD} space-y-3`}>
            <h2 className="text-lg font-bold text-white">
                Share a project between departments
            </h2>
            <GlassSelect
                aria-label="Project"
                value={id}
                onChange={(e) => pick(e.target.value)}
                className={`${FIELD} w-full`}
            >
                <option value="">Choose a project…</option>
                {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                        {p.name}
                        {Object.keys(p.split).length === 0
                            ? ' (not split)'
                            : ''}
                    </option>
                ))}
            </GlassSelect>
            {id && (
                <>
                    {departments.map((d) => (
                        <label
                            key={d.id}
                            className="flex items-center justify-between gap-3"
                        >
                            {d.name}
                            <span>
                                <input
                                    type="number"
                                    min={0}
                                    max={100}
                                    value={split[d.id] ?? ''}
                                    onChange={(e) =>
                                        setSplit({
                                            ...split,
                                            [d.id]: e.target.value,
                                        })
                                    }
                                    className={`${FIELD} w-24`}
                                />{' '}
                                %
                            </span>
                        </label>
                    ))}
                    {errors.split && (
                        <p className="text-red-400">{errors.split}</p>
                    )}
                    <button
                        type="button"
                        disabled={total > 100}
                        onClick={() =>
                            router.put(
                                `/admin/accounting/profit/${id}`,
                                {
                                    split: Object.fromEntries(
                                        Object.entries(split).map(([k, v]) => [
                                            k,
                                            Number(v || 0),
                                        ]),
                                    ),
                                },
                                { preserveScroll: true },
                            )
                        }
                        className="rounded-lg border border-white/10 px-3 py-1.5 disabled:opacity-40"
                    >
                        Save ({total}%)
                    </button>
                </>
            )}
        </div>
    );
}

export default function Profit({
    from,
    to,
    views,
    departments,
    projects,
}: {
    from: string;
    to: string;
    views: Record<keyof typeof VIEWS, Row[]>;
    departments: { id: number; name: string }[];
    projects: Project[];
}) {
    const [view, setView] = useState<keyof typeof VIEWS>('service');
    const range = (next: { from: string; to: string }) =>
        router.get('/admin/accounting/profit', next, { preserveState: true });

    return (
        <div className="mx-auto max-w-4xl space-y-5 text-sm text-zinc-300">
            <h1 className="text-2xl font-bold text-white">Profit</h1>

            <div className="flex flex-wrap items-center gap-3">
                <Link href="/admin/accounting" className={QUIET}>
                    ← Accounting
                </Link>
                <GlassDate
                    aria-label="From"
                    type="date"
                    value={from}
                    onChange={(e) => range({ from: e.target.value, to })}
                    className={`${FIELD} ml-auto`}
                />
                <GlassDate
                    aria-label="To"
                    type="date"
                    value={to}
                    onChange={(e) => range({ from, to: e.target.value })}
                    className={FIELD}
                />
            </div>
            <div className="flex flex-wrap gap-2">
                {(Object.keys(VIEWS) as (keyof typeof VIEWS)[]).map((key) => (
                    <button
                        key={key}
                        type="button"
                        aria-pressed={view === key}
                        data-chosen={view === key || undefined}
                        onClick={() => setView(key)}
                        className={`rounded-full px-4 py-1 text-xs font-bold ${view === key ? 'bg-violet-500 text-white' : 'border border-white/10'}`}
                    >
                        By {VIEWS[key].toLowerCase()}
                    </button>
                ))}
            </div>
            <div className="overflow-x-auto">
                <table className="w-full text-left">
                    <thead className="text-xs text-zinc-500">
                        <tr>
                            <th className="py-2">{VIEWS[view]}</th>
                            <th className="text-right">Received</th>
                            <th className="text-right">Direct costs</th>
                            <th className="text-right">Profit</th>
                        </tr>
                    </thead>
                    <tbody>
                        {views[view].map((row) => (
                            <tr
                                key={row.name}
                                className="border-t border-white/5"
                            >
                                <td className="py-2">{row.name}</td>
                                <td className="text-right">{row.income}</td>
                                <td className="text-right">{row.cost}</td>
                                <td className="text-right font-bold text-white">
                                    {row.profit}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            {views[view].length === 0 && <p>Nothing in these dates.</p>}
            <p className="text-xs text-zinc-500">
                BDT only. Money counts on the day it arrives. Costs are expenses
                recorded against a project; salaries and overheads are not
                shared out.
            </p>
            {view === 'department' && (
                <SplitForm projects={projects} departments={departments} />
            )}
        </div>
    );
}

Profit.layout = (page: ReactNode) => (
    <AdminLayout title="Profit">{page}</AdminLayout>
);
