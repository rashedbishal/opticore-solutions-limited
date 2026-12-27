import { router } from '@inertiajs/react';
import { useState } from 'react';
import GlassSelect from '@/cms-glass/GlassSelect';
import adminRoutes from '@/routes/admin';

const INPUT =
    'rounded-lg border border-white/8 bg-white/4 px-2 py-1.5 text-sm text-white outline-none focus:border-violet-500/50';
const CARD = 'rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-5';
const BUTTON =
    'rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-sm text-zinc-200 disabled:opacity-50';

export interface Winners {
    year: number;
    rows: {
        department_id: number;
        employee_id: number;
        note: string | null;
        by: string;
    }[];
    people: { id: number; name: string; department_id: number }[];
    past: string[];
}

function DepartmentWinner({
    year,
    department,
    winners,
}: {
    year: number;
    department: { id: number; name: string };
    winners: Winners;
}) {
    const current = winners.rows.find((r) => r.department_id === department.id);
    const [employee, setEmployee] = useState(
        String(current?.employee_id ?? ''),
    );
    const [note, setNote] = useState(current?.note ?? '');
    const team = winners.people.filter(
        (p) => p.department_id === department.id,
    );

    return (
        <li className="flex flex-wrap items-center gap-2 text-sm text-zinc-200">
            <span className="w-40">{department.name}</span>
            <GlassSelect
                aria-label={`Winner for ${department.name}`}
                value={employee}
                onChange={(e) => setEmployee(e.target.value)}
                className={INPUT}
            >
                <option value="">Choose…</option>
                {team.map((p) => (
                    <option key={p.id} value={p.id}>
                        {p.name}
                    </option>
                ))}
            </GlassSelect>
            <input
                aria-label="Note (optional)"
                className={`${INPUT} min-w-48 flex-1`}
                placeholder="Note (optional)"
                value={note}
                onChange={(e) => setNote(e.target.value)}
            />
            <button
                type="button"
                className={BUTTON}
                disabled={employee === ''}
                onClick={() =>
                    router.post(
                        adminRoutes.evaluations.winners.pick.url(),
                        {
                            year,
                            department_id: department.id,
                            employee_id: Number(employee),
                            note: note || null,
                        },
                        { preserveScroll: true },
                    )
                }
            >
                Save
            </button>
            {current && (
                <span className="text-xs text-zinc-400">
                    chosen by {current.by}
                </span>
            )}
        </li>
    );
}

/** HR picks one winner per department for the year; earlier years stay on record. */
export default function WinnersCard({
    winners,
    departments,
}: {
    winners: Winners;
    departments: { id: number; name: string }[];
}) {
    return (
        <div className={`${CARD} space-y-3`}>
            <h2 className="font-bold text-white">
                Year-end winners {winners.year}
            </h2>
            <ul className="space-y-2">
                {departments.map((d) => (
                    <DepartmentWinner
                        key={`${winners.year}-${d.id}`}
                        year={winners.year}
                        department={d}
                        winners={winners}
                    />
                ))}
            </ul>
            {winners.past.length > 0 && (
                <p className="text-xs text-zinc-400">
                    Earlier: {winners.past.join(' · ')}
                </p>
            )}
        </div>
    );
}
