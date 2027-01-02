import type { ReactNode } from 'react';
import { Link, router } from '@inertiajs/react';
import { useState } from 'react';
import { QUIET } from '@/cms-glass/buttons';
import AdminLayout from '@/components/Layout/AdminLayout';
import { askDelete } from '@/lib/ask';
import adminRoutes from '@/routes/admin';

const INPUT =
    'rounded-lg border border-white/8 bg-white/4 px-2 py-1.5 text-sm text-white outline-none focus:border-violet-500/50';
const CARD = 'rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-6';
const BUTTON =
    'rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-sm text-zinc-200 disabled:opacity-50';

interface Props {
    types: { id: number; name: string; is_active: boolean }[];
    employmentTypes: { id: number; name: string }[];
    entitlements: Record<string, string>;
    requests: {
        id: number;
        employee: string;
        type: string;
        from: string;
        to: string;
        days: number;
        status: string;
        can_decide: boolean;
    }[];
}

const routes = adminRoutes.attendance.leave;

function Cell({
    employmentTypeId,
    leaveTypeId,
    value,
}: {
    employmentTypeId: number;
    leaveTypeId: number;
    value: string;
}) {
    const [days, setDays] = useState(value);
    // leave is counted in whole days: a box holding anything else is not saved, and says why
    const whole = /^\d{1,3}$/.test(days);
    const bad = days !== '' && !whole;

    return (
        <div>
            <input
                type="number"
                min={0}
                max={365}
                step={1}
                inputMode="numeric"
                aria-label="Days per year"
                aria-invalid={bad || undefined}
                aria-describedby={
                    bad ? `whole-${employmentTypeId}-${leaveTypeId}` : undefined
                }
                value={days}
                onChange={(e) => setDays(e.target.value)}
                onBlur={() =>
                    days !== value &&
                    whole &&
                    router.put(
                        routes.entitlements.url(),
                        {
                            employment_type_id: employmentTypeId,
                            leave_type_id: leaveTypeId,
                            days,
                        },
                        { preserveScroll: true },
                    )
                }
                className={`${INPUT} w-20`}
            />
            {bad && (
                <p
                    id={`whole-${employmentTypeId}-${leaveTypeId}`}
                    role="alert"
                    className="mt-1 text-xs text-red-400"
                >
                    Whole days only
                </p>
            )}
        </div>
    );
}

export default function Leave({
    types,
    employmentTypes,
    entitlements,
    requests,
}: Props) {
    const [name, setName] = useState('');

    return (
        <div className="mx-auto max-w-5xl space-y-6">
            <h1 className="text-2xl font-bold text-white">Leave</h1>

            <div className={CARD}>
                <h2 className="mb-1 text-lg font-bold text-white">
                    Yearly allowance (days)
                </h2>
                <p className="mb-3 text-sm text-zinc-400">
                    Fixed each January to December. Unused days expire at the
                    end of the year. Click away from a box to save.
                </p>
                <div className="overflow-x-auto">
                    <table className="text-left text-sm text-zinc-300">
                        <thead>
                            <tr>
                                <th className="pr-4">Employment type</th>
                                {types.map((t) => (
                                    <th key={t.id} className="pr-4">
                                        {t.name}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {employmentTypes.map((et) => (
                                <tr key={et.id}>
                                    <td className="py-1 pr-4">{et.name}</td>
                                    {types.map((t) => (
                                        <td key={t.id} className="pr-4">
                                            <Cell
                                                employmentTypeId={et.id}
                                                leaveTypeId={t.id}
                                                value={
                                                    entitlements[
                                                        `${et.id}:${t.id}`
                                                    ] ?? '0'
                                                }
                                            />
                                        </td>
                                    ))}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                <p className="mt-3 text-sm text-zinc-400">
                    Every allowance starts at 0 days. Staff cannot ask for a
                    kind of leave until you fill in its days for their
                    employment type.
                </p>
                <ul className="mt-4 space-y-2 text-sm text-zinc-300">
                    {types.map((t) => (
                        <li key={t.id} className="flex items-center gap-3">
                            <span className={t.is_active ? '' : 'opacity-60'}>
                                {t.name}
                                {!t.is_active && ' (hidden)'}
                            </span>
                            <button
                                type="button"
                                className={BUTTON}
                                onClick={() =>
                                    router.put(
                                        routes.types.update.url(t.id),
                                        { is_active: !t.is_active },
                                        { preserveScroll: true },
                                    )
                                }
                            >
                                {t.is_active ? 'Hide' : 'Show'}
                            </button>
                            <button
                                type="button"
                                className={`${BUTTON} border-red-500/30 text-red-400 hover:bg-red-500/10`}
                                onClick={async () =>
                                    (await askDelete(t.name)) &&
                                    router.delete(
                                        routes.types.destroy.url(t.id),
                                        {
                                            preserveScroll: true,
                                        },
                                    )
                                }
                            >
                                Delete
                            </button>
                        </li>
                    ))}
                </ul>
                <div className="mt-4 flex flex-wrap items-center gap-3 text-sm text-zinc-300">
                    <input
                        aria-label="New leave type"
                        placeholder="New kind of leave"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className={INPUT}
                    />
                    <button
                        type="button"
                        className={BUTTON}
                        disabled={!name}
                        onClick={() =>
                            router.post(
                                routes.types.store.url(),
                                { name },
                                {
                                    preserveScroll: true,
                                    onSuccess: () => setName(''),
                                },
                            )
                        }
                    >
                        Add leave type
                    </button>
                </div>
            </div>

            <div className={CARD}>
                <h2 className="mb-2 text-lg font-bold text-white">Requests</h2>
                <ul className="space-y-2 text-sm text-zinc-300">
                    {requests.map((r) => (
                        <li key={r.id}>
                            {r.employee}: {r.type}, {r.from} to {r.to} (
                            {`${r.days} ${r.days === 1 ? 'day' : 'days'}`}) ·{' '}
                            <span className="text-zinc-500">
                                {r.status.replace('_', ' ')}
                            </span>
                            {r.can_decide && (
                                <span className="ml-3 inline-flex gap-2">
                                    {[true, false].map((approve) => (
                                        <button
                                            key={String(approve)}
                                            type="button"
                                            className={BUTTON}
                                            onClick={() =>
                                                router.post(
                                                    routes.decide.url(r.id),
                                                    { approve },
                                                    { preserveScroll: true },
                                                )
                                            }
                                        >
                                            {r.status === 'pending'
                                                ? approve
                                                    ? 'Approve'
                                                    : 'Reject'
                                                : approve
                                                  ? 'Agree to cancel'
                                                  : 'Keep the leave'}
                                        </button>
                                    ))}
                                </span>
                            )}
                        </li>
                    ))}
                </ul>
            </div>

            <Link href={adminRoutes.attendance.index.url()} className={QUIET}>
                ← Attendance
            </Link>
        </div>
    );
}

Leave.layout = (page: ReactNode) => (
    <AdminLayout title="Leave" showErrors>
        {page}
    </AdminLayout>
);
