import type { ReactNode } from 'react';
import { Head, router, useForm, usePage } from '@inertiajs/react';
import { QUIET_DANGER, QUIET_SMALL } from '@/cms-glass/buttons';
import GlassDate from '@/cms-glass/GlassDate';
import GlassSelect from '@/cms-glass/GlassSelect';
import StaffLayout from '@/components/Layout/StaffLayout';
import StatusChip from '@/components/UI/StatusChip';

interface Row {
    id: number;
    employee: string;
    type: string;
    from: string;
    to: string;
    days: string;
    hours?: string | null;
    reason: string | null;
    status: string;
}

interface Props {
    year: number;
    allow_half_day: boolean;
    hour_step: string | null;
    hours_per_day: string;
    balances: { id: number; name: string; entitled: string; left: string }[];
    optional?: {
        allowed: number;
        holidays: { id: number; name: string; date: string; taken: boolean }[];
    };
    mine: Row[];
    to_decide: Row[];
}

const INPUT =
    'w-full rounded-xl border border-theme bg-theme-surface px-3 py-2 text-sm';

const STATUS: Record<string, string> = {
    pending: 'Waiting for approval',
    approved: 'Approved',
    rejected: 'Rejected',
    cancelled: 'Cancelled',
    cancel_requested: 'Cancellation waiting for HR',
};

const length = (l: { days: string; hours?: string | null }) =>
    l.hours
        ? `${Number(l.hours)} hours`
        : `${Number(l.days)} ${Number(l.days) === 1 ? 'day' : 'days'}`;

export default function StaffLeave({
    year,
    allow_half_day,
    hour_step,
    hours_per_day,
    balances,
    optional,
    mine,
    to_decide,
}: Props) {
    const form = useForm({
        leave_type_id: balances[0] ? String(balances[0].id) : '',
        from_date: '',
        to_date: '',
        half_day: false,
        hours: '',
        reason: '',
    });
    const errors = usePage().props.errors as Record<string, string | undefined>;
    const post = (url: string, data: Record<string, unknown> = {}) =>
        router.post(url, data as Record<string, never>, {
            preserveScroll: true,
        });

    return (
        <>
            <Head title="My leave" />
            <h1 className="text-3xl font-black">Leave {year}</h1>
            {optional && optional.holidays.length > 0 && (
                <section className="neo-panel mt-6 rounded-2xl p-6 text-sm">
                    <h2 className="mb-2 text-lg font-bold">
                        Optional holidays (you may take {optional.allowed} a
                        year)
                    </h2>
                    <ul className="space-y-1">
                        {optional.holidays.map((h) => (
                            <li key={h.id}>
                                {h.date} · {h.name}{' '}
                                <button
                                    type="button"
                                    onClick={() =>
                                        router.post(
                                            `/staff/leave/optional-holidays/${h.id}`,
                                            {},
                                            { preserveScroll: true },
                                        )
                                    }
                                    className={QUIET_SMALL}
                                >
                                    {h.taken ? 'Give back' : 'Take it'}
                                </button>
                            </li>
                        ))}
                    </ul>
                </section>
            )}

            <ul data-tiles className="mt-4 grid gap-3 sm:grid-cols-3">
                {balances.map((b) => (
                    <li
                        key={b.id}
                        className="neo-panel rounded-2xl p-4 text-sm"
                    >
                        <p className="text-xs font-bold text-theme-muted">
                            {b.name}
                        </p>
                        <p className="text-2xl font-black">{Number(b.left)}</p>
                        <p className="text-xs text-theme-muted">
                            of {Number(b.entitled)} days left
                        </p>
                    </li>
                ))}
            </ul>

            {to_decide.length > 0 && (
                <section className="mt-8">
                    <h2 className="mb-2 text-lg font-bold">Waiting for you</h2>
                    <ul className="space-y-2 text-sm">
                        {to_decide.map((l) => (
                            <li
                                key={l.id}
                                className="neo-panel rounded-2xl p-4"
                            >
                                <strong>{l.employee}</strong>: {l.type},{' '}
                                {l.from} to {l.to} ({length(l)}){' '}
                                {l.status === 'cancel_requested' &&
                                    '(wants to cancel) '}
                                {l.reason && `— ${l.reason}`}
                                <span className="ml-3 inline-flex gap-2">
                                    {[true, false].map((approve) => (
                                        <button
                                            key={String(approve)}
                                            type="button"
                                            className="rounded-lg border border-theme px-3 py-1 text-xs font-bold"
                                            onClick={() =>
                                                post(
                                                    `/staff/leave/${l.id}/decision`,
                                                    { approve },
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
                    {errors.leave && (
                        <p className="mt-1 text-xs text-red-500">
                            {errors.leave}
                        </p>
                    )}
                </section>
            )}

            {/* the wide column: the request form beside my requests */}
            <div className="portal-split portal-split-wide">
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        form.post('/staff/leave', {
                            preserveScroll: true,
                            onSuccess: () =>
                                form.reset('from_date', 'to_date', 'reason'),
                        });
                    }}
                    className="neo-panel mt-8 space-y-3 rounded-2xl p-6"
                >
                    <h2 className="text-lg font-bold">Ask for leave</h2>
                    <div className="grid gap-3 sm:grid-cols-3">
                        <div>
                            <label
                                htmlFor="leave_type"
                                className="mb-1 block text-xs font-bold"
                            >
                                Kind of leave
                            </label>
                            <GlassSelect
                                id="leave_type"
                                value={form.data.leave_type_id}
                                onChange={(e) =>
                                    form.setData(
                                        'leave_type_id',
                                        e.target.value,
                                    )
                                }
                                className={INPUT}
                            >
                                {balances.map((b) => (
                                    <option key={b.id} value={b.id}>
                                        {b.name}
                                    </option>
                                ))}
                            </GlassSelect>
                            {errors.leave_type_id && (
                                <p className="mt-1 text-xs text-red-500">
                                    {errors.leave_type_id}
                                </p>
                            )}
                        </div>
                        <div>
                            <label
                                htmlFor="from_date"
                                className="mb-1 block text-xs font-bold"
                            >
                                First day
                            </label>
                            <GlassDate
                                id="from_date"
                                type="date"
                                value={form.data.from_date}
                                onChange={(e) =>
                                    form.setData('from_date', e.target.value)
                                }
                                className={INPUT}
                            />
                            {errors.from_date && (
                                <p className="mt-1 text-xs text-red-500">
                                    {errors.from_date}
                                </p>
                            )}
                        </div>
                        <div>
                            <label
                                htmlFor="to_date"
                                className="mb-1 block text-xs font-bold"
                            >
                                Last day
                            </label>
                            <GlassDate
                                id="to_date"
                                type="date"
                                value={form.data.to_date}
                                onChange={(e) =>
                                    form.setData('to_date', e.target.value)
                                }
                                className={INPUT}
                            />
                            {errors.to_date && (
                                <p className="mt-1 text-xs text-red-500">
                                    {errors.to_date}
                                </p>
                            )}
                        </div>
                    </div>
                    {allow_half_day && (
                        <label className="flex items-center gap-2 text-sm">
                            <input
                                type="checkbox"
                                checked={form.data.half_day}
                                onChange={(e) =>
                                    form.setData('half_day', e.target.checked)
                                }
                            />
                            Half day (one day only)
                        </label>
                    )}
                    {hour_step && (
                        <div>
                            <label
                                htmlFor="hours"
                                className="mb-1 block text-xs font-bold"
                            >
                                Or only some hours of one day (steps of{' '}
                                {hour_step}, less than {Number(hours_per_day)})
                            </label>
                            <input
                                id="hours"
                                type="number"
                                min={hour_step}
                                step={hour_step}
                                value={form.data.hours}
                                onChange={(e) =>
                                    form.setData('hours', e.target.value)
                                }
                                className={INPUT}
                            />
                            {errors.hours && (
                                <p className="mt-1 text-xs text-red-500">
                                    {errors.hours}
                                </p>
                            )}
                        </div>
                    )}
                    {errors.half_day && (
                        <p className="text-xs text-red-500">
                            {errors.half_day}
                        </p>
                    )}
                    <div>
                        <label
                            htmlFor="reason"
                            className="mb-1 block text-xs font-bold"
                        >
                            Reason (optional)
                        </label>
                        <input
                            id="reason"
                            value={form.data.reason}
                            onChange={(e) =>
                                form.setData('reason', e.target.value)
                            }
                            className={INPUT}
                        />
                    </div>
                    <button
                        type="submit"
                        disabled={
                            form.processing ||
                            !form.data.from_date ||
                            !form.data.to_date
                        }
                        className="rounded-xl bg-foreground px-5 py-2 text-xs font-black tracking-widest text-background uppercase disabled:opacity-50"
                    >
                        Send request
                    </button>
                </form>

                <section className="neo-panel mt-8 rounded-2xl p-6">
                    <h2 className="mb-2 text-lg font-bold">My requests</h2>
                    {mine.length === 0 ? (
                        <p className="text-sm text-theme-muted">Nothing yet.</p>
                    ) : (
                        <ul className="space-y-2 text-sm">
                            {mine.map((l) => (
                                <li
                                    key={l.id}
                                    className="flex flex-wrap items-center gap-2"
                                >
                                    <span>
                                        {l.type}: {l.from} to {l.to} (
                                        {length(l)})
                                    </span>
                                    <span className="text-xs text-theme-muted">
                                        <StatusChip
                                            status={l.status}
                                            label={STATUS[l.status]}
                                        />
                                    </span>
                                    {(l.status === 'pending' ||
                                        l.status === 'approved') && (
                                        <button
                                            type="button"
                                            className={QUIET_DANGER}
                                            onClick={() =>
                                                post(
                                                    `/staff/leave/${l.id}/cancel`,
                                                )
                                            }
                                        >
                                            Cancel
                                        </button>
                                    )}
                                </li>
                            ))}
                        </ul>
                    )}
                </section>
            </div>
        </>
    );
}

StaffLeave.layout = (page: ReactNode) => <StaffLayout>{page}</StaffLayout>;
