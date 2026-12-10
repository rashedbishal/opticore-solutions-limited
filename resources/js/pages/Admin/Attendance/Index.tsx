import type { ReactNode } from 'react';
import { Link, router, useForm } from '@inertiajs/react';
import AdminLayout from '@/components/Layout/AdminLayout';
import adminRoutes from '@/routes/admin';

const INPUT =
    'rounded-lg border border-white/8 bg-white/4 px-3 py-2 text-sm text-white outline-none focus:border-violet-500/50';
const LABEL =
    'mb-1 block font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/70 uppercase';
const CARD = 'rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-6';
const BUTTON =
    'rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-sm text-zinc-200 disabled:opacity-50';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

interface Props {
    waiting: {
        id: number;
        employee: string;
        kind: string;
        date: string;
        new_start: string | null;
        new_end: string | null;
        reason: string;
    }[];
    date: string;
    rows: {
        employee_id: number;
        name: string;
        started: string | null;
        ended: string | null;
        ended_by: string | null;
        late_minutes: number | null;
        source: string | null;
        is_off_day: boolean | null;
        remote_day: boolean;
    }[];
    settings: {
        office_start: string;
        office_end: string;
        grace_minutes: number;
        office_ips: string;
        weekly_off_days: number[];
    };
}

export default function AttendanceIndex({
    date,
    rows,
    settings,
    waiting,
}: Props) {
    const form = useForm(settings);
    const routes = adminRoutes.attendance;

    const toggleDay = (day: number) =>
        form.setData(
            'weekly_off_days',
            form.data.weekly_off_days.includes(day)
                ? form.data.weekly_off_days.filter((d) => d !== day)
                : [...form.data.weekly_off_days, day],
        );

    return (
        <div className="mx-auto max-w-5xl space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-3">
                <h1 className="text-2xl font-bold text-white">Attendance</h1>
                <Link
                    href={adminRoutes.attendance.holidays.index.url()}
                    className="text-sm text-cyan-300"
                >
                    Holidays →
                </Link>
                <Link
                    href={adminRoutes.attendance.leave.index.url()}
                    className="text-sm text-cyan-300"
                >
                    Leave →
                </Link>
                <label className="text-sm text-zinc-300">
                    Day
                    <input
                        type="date"
                        value={date}
                        onChange={(e) =>
                            router.get(
                                routes.index.url({
                                    query: { date: e.target.value },
                                }),
                            )
                        }
                        className={`${INPUT} ml-2`}
                    />
                </label>
            </div>

            {waiting.length > 0 && (
                <div className={CARD}>
                    <h2 className="mb-2 text-lg font-bold text-white">
                        Waiting for you
                    </h2>
                    <ul className="space-y-2 text-sm text-zinc-300">
                        {waiting.map((r) => (
                            <li key={r.id}>
                                {r.employee}:{' '}
                                {r.kind === 'field'
                                    ? 'field work'
                                    : `times ${r.new_start}–${r.new_end}`}{' '}
                                on {r.date} — {r.reason}
                                <span className="ml-3 inline-flex gap-2">
                                    {[true, false].map((approve) => (
                                        <button
                                            key={String(approve)}
                                            type="button"
                                            className={BUTTON}
                                            onClick={() =>
                                                router.post(
                                                    routes.requests.decide.url(
                                                        r.id,
                                                    ),
                                                    { approve },
                                                    { preserveScroll: true },
                                                )
                                            }
                                        >
                                            {approve ? 'Approve' : 'Reject'}
                                        </button>
                                    ))}
                                </span>
                            </li>
                        ))}
                    </ul>
                </div>
            )}

            <div className={CARD}>
                <table className="w-full text-left text-sm text-zinc-300">
                    <thead>
                        <tr className={LABEL}>
                            <th className="py-2">Employee</th>
                            <th>Started</th>
                            <th>Ended</th>
                            <th>Late</th>
                            <th>From</th>
                            <th>Remote day</th>
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map((r) => (
                            <tr
                                key={r.employee_id}
                                className="border-t border-white/5"
                            >
                                <td className="py-2">{r.name}</td>
                                <td>{r.started ?? 'Absent'}</td>
                                <td>
                                    {r.ended
                                        ? `${r.ended}${r.ended_by === 'system' ? ' (auto)' : ''}`
                                        : r.started
                                          ? 'Working'
                                          : '—'}
                                </td>
                                <td>
                                    {r.late_minutes
                                        ? `${r.late_minutes} min`
                                        : '—'}
                                </td>
                                <td>
                                    {r.source ?? '—'}
                                    {r.is_off_day && ' · off day'}
                                </td>
                                <td>
                                    <label className="flex items-center gap-2">
                                        <input
                                            type="checkbox"
                                            aria-label={`Remote day for ${r.name}`}
                                            checked={r.remote_day}
                                            onChange={() =>
                                                router.post(
                                                    routes.remote.url(),
                                                    {
                                                        employee_id:
                                                            r.employee_id,
                                                        work_date: date,
                                                    },
                                                    { preserveScroll: true },
                                                )
                                            }
                                        />
                                        Allowed
                                    </label>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            <form
                onSubmit={(e) => {
                    e.preventDefault();
                    form.put(routes.settings.url(), { preserveScroll: true });
                }}
                className={`${CARD} space-y-4`}
            >
                <h2 className="text-lg font-bold text-white">Rules</h2>
                <div className="grid gap-4 sm:grid-cols-3">
                    <div>
                        <label htmlFor="office_start" className={LABEL}>
                            Office opens
                        </label>
                        <input
                            id="office_start"
                            type="time"
                            value={form.data.office_start}
                            onChange={(e) =>
                                form.setData('office_start', e.target.value)
                            }
                            className={INPUT}
                        />
                    </div>
                    <div>
                        <label htmlFor="office_end" className={LABEL}>
                            Office closes (forgotten end-work is set to this)
                        </label>
                        <input
                            id="office_end"
                            type="time"
                            value={form.data.office_end}
                            onChange={(e) =>
                                form.setData('office_end', e.target.value)
                            }
                            className={INPUT}
                        />
                    </div>
                    <div>
                        <label htmlFor="grace" className={LABEL}>
                            Late after (minutes)
                        </label>
                        <input
                            id="grace"
                            type="number"
                            min={0}
                            value={form.data.grace_minutes}
                            onChange={(e) =>
                                form.setData(
                                    'grace_minutes',
                                    Number(e.target.value),
                                )
                            }
                            className={INPUT}
                        />
                    </div>
                </div>
                <fieldset>
                    <legend className={LABEL}>Weekly off days</legend>
                    <div className="flex gap-3 text-sm text-zinc-300">
                        {DAYS.map((label, day) => (
                            <label
                                key={label}
                                className="flex items-center gap-1"
                            >
                                <input
                                    type="checkbox"
                                    checked={form.data.weekly_off_days.includes(
                                        day,
                                    )}
                                    onChange={() => toggleDay(day)}
                                />
                                {label}
                            </label>
                        ))}
                    </div>
                </fieldset>
                <div>
                    <label htmlFor="ips" className={LABEL}>
                        Office internet addresses (one per line, like
                        203.0.113.5 or 203.0.113.0/24). Leave empty to allow
                        sign-in from anywhere.
                    </label>
                    <textarea
                        id="ips"
                        rows={3}
                        value={form.data.office_ips}
                        onChange={(e) =>
                            form.setData('office_ips', e.target.value)
                        }
                        className={`${INPUT} w-full`}
                    />
                </div>
                <button
                    type="submit"
                    disabled={form.processing}
                    className={BUTTON}
                >
                    Save rules
                </button>
            </form>
        </div>
    );
}

AttendanceIndex.layout = (page: ReactNode) => (
    <AdminLayout title="Attendance">{page}</AdminLayout>
);
