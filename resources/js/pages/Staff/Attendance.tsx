import type { ReactNode } from 'react';
import { Head, router, useForm, usePage } from '@inertiajs/react';
import GlassDate from '@/cms-glass/GlassDate';
import GlassSelect from '@/cms-glass/GlassSelect';
import StaffLayout from '@/components/Layout/StaffLayout';
import StatusChip from '@/components/UI/StatusChip';

interface Request {
    id: number;
    employee: string;
    kind: string;
    date: string;
    new_start: string | null;
    new_end: string | null;
    reason: string;
    status: string;
}

interface Props {
    days: {
        date: string;
        started: string;
        ended: string | null;
        late_minutes: number;
        source: string;
        is_off_day: boolean;
    }[];
    mine: Request[];
    to_decide: Request[];
    extra?: { id: number; date: string; hours: string; note: string }[];
}

const INPUT =
    'w-full rounded-xl border border-theme bg-theme-surface px-3 py-2 text-sm';

const describe = (r: Request) =>
    r.kind === 'field'
        ? 'field work'
        : `correction to ${r.new_start}–${r.new_end}`;

export default function StaffAttendance({
    days,
    mine,
    to_decide,
    extra = [],
}: Props) {
    const more = useForm({ work_date: '', hours: '', note: '' });
    const form = useForm({
        kind: 'correction',
        work_date: '',
        new_start: '',
        new_end: '',
        reason: '',
    });
    const errors = usePage().props.errors as Record<string, string | undefined>;

    return (
        <>
            <Head title="My attendance" />
            <h1 className="text-3xl font-black">My attendance</h1>

            {to_decide.length > 0 && (
                <section className="mt-6">
                    <h2 className="mb-2 text-lg font-bold">Waiting for you</h2>
                    <ul className="space-y-2 text-sm">
                        {to_decide.map((r) => (
                            <li
                                key={r.id}
                                className="neo-panel rounded-2xl p-4"
                            >
                                <strong>{r.employee}</strong>: {describe(r)} on{' '}
                                {r.date} — {r.reason}
                                <span className="ml-3 inline-flex gap-2">
                                    {[true, false].map((approve) => (
                                        <button
                                            key={String(approve)}
                                            type="button"
                                            className="rounded-lg border border-theme px-3 py-1 text-xs font-bold"
                                            onClick={() =>
                                                router.post(
                                                    `/staff/attendance/requests/${r.id}/decision`,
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
                    {errors.request && (
                        <p className="mt-1 text-xs text-red-500">
                            {errors.request}
                        </p>
                    )}
                </section>
            )}

            <div className="neo-panel mt-6 overflow-x-auto rounded-2xl p-4 sm:p-6">
                <table data-cards="off" className="w-full text-left text-sm">
                    <thead className="text-xs text-theme-muted">
                        <tr>
                            <th className="py-2">Day</th>
                            <th>Started</th>
                            <th>Ended</th>
                            <th>Late</th>
                            <th>From</th>
                        </tr>
                    </thead>
                    <tbody>
                        {days.map((d) => (
                            <tr key={d.date} className="border-t border-theme">
                                <td className="py-2">
                                    {d.date}
                                    {d.is_off_day && (
                                        <span className="ml-1 text-xs text-theme-muted">
                                            off day
                                        </span>
                                    )}
                                </td>
                                <td>{d.started}</td>
                                <td>{d.ended ?? 'Working'}</td>
                                <td>
                                    {d.late_minutes > 0
                                        ? `${d.late_minutes} min`
                                        : '—'}
                                </td>
                                <td>{d.source}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            <form
                onSubmit={(e) => {
                    e.preventDefault();
                    form.post('/staff/attendance/requests', {
                        preserveScroll: true,
                        onSuccess: () =>
                            form.reset(
                                'work_date',
                                'new_start',
                                'new_end',
                                'reason',
                            ),
                    });
                }}
                className="neo-panel mt-8 space-y-3 rounded-2xl p-6"
            >
                <h2 className="text-lg font-bold">
                    Something wrong? Ask for a fix
                </h2>
                <div className="grid gap-3 sm:grid-cols-4">
                    <div>
                        <label
                            htmlFor="kind"
                            className="mb-1 block text-xs font-bold"
                        >
                            What
                        </label>
                        <GlassSelect
                            id="kind"
                            value={form.data.kind}
                            onChange={(e) =>
                                form.setData('kind', e.target.value)
                            }
                            className={INPUT}
                        >
                            <option value="correction">Fix my times</option>
                            <option value="field">I was on field work</option>
                        </GlassSelect>
                    </div>
                    <div>
                        <label
                            htmlFor="work_date"
                            className="mb-1 block text-xs font-bold"
                        >
                            Day
                        </label>
                        <GlassDate
                            id="work_date"
                            type="date"
                            value={form.data.work_date}
                            onChange={(e) =>
                                form.setData('work_date', e.target.value)
                            }
                            className={INPUT}
                        />
                        {errors.work_date && (
                            <p className="mt-1 text-xs text-red-500">
                                {errors.work_date}
                            </p>
                        )}
                    </div>
                    {form.data.kind === 'correction' && (
                        <>
                            <div>
                                <label
                                    htmlFor="new_start"
                                    className="mb-1 block text-xs font-bold"
                                >
                                    Started at
                                </label>
                                <GlassDate
                                    id="new_start"
                                    type="time"
                                    value={form.data.new_start}
                                    onChange={(e) =>
                                        form.setData(
                                            'new_start',
                                            e.target.value,
                                        )
                                    }
                                    className={INPUT}
                                />
                            </div>
                            <div>
                                <label
                                    htmlFor="new_end"
                                    className="mb-1 block text-xs font-bold"
                                >
                                    Ended at
                                </label>
                                <GlassDate
                                    id="new_end"
                                    type="time"
                                    value={form.data.new_end}
                                    onChange={(e) =>
                                        form.setData('new_end', e.target.value)
                                    }
                                    className={INPUT}
                                />
                                {errors.new_end && (
                                    <p className="mt-1 text-xs text-red-500">
                                        {errors.new_end}
                                    </p>
                                )}
                            </div>
                        </>
                    )}
                </div>
                <div>
                    <label
                        htmlFor="reason"
                        className="mb-1 block text-xs font-bold"
                    >
                        Why
                    </label>
                    <input
                        id="reason"
                        value={form.data.reason}
                        onChange={(e) => form.setData('reason', e.target.value)}
                        className={INPUT}
                    />
                </div>
                <button
                    type="submit"
                    disabled={
                        form.processing ||
                        !form.data.work_date ||
                        !form.data.reason
                    }
                    className="rounded-xl bg-foreground px-5 py-2 text-xs font-black tracking-widest text-background uppercase disabled:opacity-50"
                >
                    Send request
                </button>
            </form>

            {mine.length > 0 && (
                <section className="neo-panel mt-6 rounded-2xl p-6">
                    <h2 className="mb-2 text-lg font-bold">My requests</h2>
                    <ul className="space-y-1 text-sm">
                        {mine.map((r) => (
                            <li key={r.id}>
                                {r.date}: {describe(r)} —{' '}
                                <StatusChip status={r.status} />
                            </li>
                        ))}
                    </ul>
                </section>
            )}

            <form
                onSubmit={(e) => {
                    e.preventDefault();
                    more.post('/staff/attendance/extra-hours', {
                        preserveScroll: true,
                        onSuccess: () => more.reset(),
                    });
                }}
                className="neo-panel mt-6 space-y-2 rounded-2xl p-6 text-sm"
            >
                <h2 className="text-lg font-bold">Extra hours</h2>
                <p className="text-xs text-theme-muted">
                    For the record only. Extra hours are not paid.
                </p>
                <div className="flex flex-wrap gap-2">
                    <GlassDate
                        aria-label="Day of the extra hours"
                        type="date"
                        value={more.data.work_date}
                        onChange={(e) =>
                            more.setData('work_date', e.target.value)
                        }
                        className={`${INPUT} !w-44`}
                    />
                    <input
                        aria-label="Hours"
                        type="number"
                        min="0.25"
                        step="0.25"
                        placeholder="Hours"
                        value={more.data.hours}
                        onChange={(e) => more.setData('hours', e.target.value)}
                        className={`${INPUT} !w-24`}
                    />
                    <input
                        aria-label="What the extra hours were for"
                        placeholder="What for"
                        value={more.data.note}
                        onChange={(e) => more.setData('note', e.target.value)}
                        className={`${INPUT} flex-1`}
                    />
                    <button
                        type="submit"
                        disabled={
                            more.processing ||
                            !more.data.work_date ||
                            !more.data.hours ||
                            !more.data.note
                        }
                        className="rounded-xl border border-theme px-4 text-xs font-bold disabled:opacity-50"
                    >
                        Record
                    </button>
                </div>
                <ul>
                    {extra.map((x) => (
                        <li key={x.id}>
                            {x.date}: {x.hours} h, {x.note}
                        </li>
                    ))}
                </ul>
            </form>
        </>
    );
}

StaffAttendance.layout = (page: ReactNode) => <StaffLayout>{page}</StaffLayout>;
