import type { FormEventHandler, ReactNode } from 'react';
import { Link, router, useForm } from '@inertiajs/react';
import { useState } from 'react';
import { QUIET } from '@/cms-glass/buttons';
import GlassDate from '@/cms-glass/GlassDate';
import GlassSelect from '@/cms-glass/GlassSelect';
import { SaveAction } from '@/components/Admin/RowActions';
import AdminLayout from '@/components/Layout/AdminLayout';
import StatusChip from '@/components/UI/StatusChip';
import adminRoutes from '@/routes/admin';

const INPUT =
    'block w-full rounded-lg border border-white/8 bg-white/4 px-3 py-2 text-sm text-white placeholder-white/20 outline-none focus:border-violet-500/50';
const LABEL = 'mb-1 block text-sm font-medium text-violet-400/70';
const CARD = 'rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-6';
const PRIMARY =
    'rounded-lg border border-violet-400/30 bg-violet-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50';
const SECONDARY =
    'rounded-lg border border-white/10 bg-white/[0.04] px-4 py-2 text-sm text-zinc-200 disabled:opacity-50';

const TYPE_LABELS: Record<string, string> = {
    resignation: 'Resignation',
    termination: 'Company ended the job',
    contract_end: 'Contract ended',
    other: 'Other',
};

interface Props {
    employee: {
        id: number;
        name: string;
        code: string;
        status: string;
        type: string;
        notice_days: number;
        is_team_leader: boolean;
    };
    types: string[];
    open: {
        id: number;
        type: string;
        reason: string | null;
        notice_given_on: string;
        last_working_day: string;
        started_by: string | null;
        items: {
            id: number;
            title: string;
            done: boolean;
            done_by: string | null;
            note: string | null;
        }[];
    } | null;
    blockers: string[];
    history: {
        id: number;
        type: string;
        status: string;
        last_working_day: string;
        closing_note: string | null;
        status_completed?: boolean;
        settlement?: {
            amount: string | null;
            note: string | null;
            paid: boolean;
        };
    }[];
}

function Settlement({
    employeeId,
    record,
}: {
    employeeId: number;
    record: Props['history'][number];
}) {
    const form = useForm({
        settlement_amount: record.settlement?.amount ?? '',
        settlement_note: record.settlement?.note ?? '',
        paid: false,
    });

    if (record.settlement?.paid) {
        return (
            <p className="text-xs text-emerald-400">
                Final settlement paid: {record.settlement.amount} BDT.{' '}
                {record.settlement.note}
            </p>
        );
    }

    return (
        <form
            onSubmit={(e) => {
                e.preventDefault();
                form.put(
                    adminRoutes.employees.offboarding.settlement.url({
                        employee: employeeId,
                        offboarding: record.id,
                    }),
                    { preserveScroll: true },
                );
            }}
            className="mt-1 flex flex-wrap items-center gap-2"
        >
            <input
                aria-label="Final settlement amount"
                placeholder="Final settlement (BDT)"
                type="number"
                min={0}
                step="0.01"
                value={form.data.settlement_amount}
                onChange={(e) =>
                    form.setData('settlement_amount', e.target.value)
                }
                className={`${INPUT} !w-52`}
            />
            <input
                aria-label="How it was worked out"
                placeholder="How it was worked out"
                value={form.data.settlement_note}
                onChange={(e) =>
                    form.setData('settlement_note', e.target.value)
                }
                className={`${INPUT} !w-64`}
            />
            <label className="flex items-center gap-1 text-xs">
                <input
                    type="checkbox"
                    checked={form.data.paid}
                    onChange={(e) => form.setData('paid', e.target.checked)}
                />
                Paid
            </label>
            <SaveAction
                label="Save"
                disabled={form.processing || form.data.settlement_amount === ''}
            />
        </form>
    );
}

export default function Offboarding({
    employee,
    types,
    open,
    blockers,
    history,
}: Props) {
    const start = useForm({
        type: 'resignation',
        reason: '',
        notice_given_on: new Date().toLocaleDateString('en-CA'),
        last_working_day: '',
    });
    const [closingNote, setClosingNote] = useState('');
    const errors = start.errors as Record<string, string | undefined>;
    const page = adminRoutes.employees.offboarding;

    const submitStart: FormEventHandler = (e) => {
        e.preventDefault();
        start.post(page.start.url(employee.id), { preserveScroll: true });
    };

    const complete = () => {
        if (open === null) {
            return;
        }

        router.post(
            page.complete.url({ employee: employee.id, offboarding: open.id }),
            { closing_note: closingNote },
            { preserveScroll: true },
        );
    };

    return (
        <div className="mx-auto max-w-3xl space-y-6">
            <div>
                <p className="font-mono text-xs text-violet-300">
                    {employee.code} · {employee.type}
                </p>
                <h1 className="text-2xl font-bold text-white">
                    Leaving: {employee.name}
                </h1>
                <p className="flex items-center gap-2 text-sm text-zinc-400">
                    Status: <StatusChip status={employee.status} />
                </p>
            </div>

            {employee.status === 'former' && (
                <p className="rounded-lg border border-white/10 p-4 text-sm text-zinc-300">
                    {employee.name} has left. Their login is switched off.
                </p>
            )}

            {!open && employee.status === 'active' && (
                <form onSubmit={submitStart} className={`${CARD} space-y-4`}>
                    <h2 className="text-lg font-bold text-white">
                        Start the leaving process
                    </h2>
                    <p className="text-sm text-zinc-400">
                        The notice period for {employee.type} is{' '}
                        {employee.notice_days} days. Leave the last working day
                        empty to use it.
                    </p>
                    <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                            <label htmlFor="type" className={LABEL}>
                                Why they are leaving
                            </label>
                            <GlassSelect
                                id="type"
                                value={start.data.type}
                                onChange={(e) =>
                                    start.setData('type', e.target.value)
                                }
                                className={INPUT}
                            >
                                {types.map((type) => (
                                    <option key={type} value={type}>
                                        {TYPE_LABELS[type] ?? type}
                                    </option>
                                ))}
                            </GlassSelect>
                        </div>
                        <div>
                            <label htmlFor="notice_given_on" className={LABEL}>
                                Notice given on
                            </label>
                            <GlassDate
                                id="notice_given_on"
                                type="date"
                                value={start.data.notice_given_on}
                                onChange={(e) =>
                                    start.setData(
                                        'notice_given_on',
                                        e.target.value,
                                    )
                                }
                                className={INPUT}
                            />
                        </div>
                        <div>
                            <label htmlFor="last_working_day" className={LABEL}>
                                Last working day (optional)
                            </label>
                            <GlassDate
                                id="last_working_day"
                                type="date"
                                value={start.data.last_working_day}
                                onChange={(e) =>
                                    start.setData(
                                        'last_working_day',
                                        e.target.value,
                                    )
                                }
                                className={INPUT}
                            />
                            {errors.last_working_day && (
                                <p className="mt-1 text-xs text-red-400">
                                    {errors.last_working_day}
                                </p>
                            )}
                        </div>
                        <div className="sm:col-span-2">
                            <label htmlFor="reason" className={LABEL}>
                                Note (optional)
                            </label>
                            <textarea
                                id="reason"
                                rows={2}
                                value={start.data.reason}
                                onChange={(e) =>
                                    start.setData('reason', e.target.value)
                                }
                                className={INPUT}
                            />
                        </div>
                    </div>
                    {errors.employee && (
                        <p className="text-xs text-red-400">
                            {errors.employee}
                        </p>
                    )}
                    <button
                        type="submit"
                        disabled={start.processing}
                        className={PRIMARY}
                    >
                        Start leaving process
                    </button>
                </form>
            )}

            {open && (
                <>
                    <div className={`${CARD} space-y-1 text-sm text-zinc-300`}>
                        <h2 className="text-lg font-bold text-white">
                            {TYPE_LABELS[open.type] ?? open.type}
                        </h2>
                        <p>Notice given: {open.notice_given_on}</p>
                        <p>
                            Last working day:{' '}
                            <strong>{open.last_working_day}</strong>
                        </p>
                        {open.reason && <p>Note: {open.reason}</p>}
                        {open.started_by && (
                            <p className="text-xs text-zinc-500">
                                Started by {open.started_by}
                            </p>
                        )}
                    </div>

                    <div className={CARD}>
                        <h2 className="mb-3 text-lg font-bold text-white">
                            Checklist
                        </h2>
                        <ul className="space-y-2">
                            {open.items.map((item) => (
                                <li key={item.id}>
                                    <label className="flex items-start gap-3 text-sm text-zinc-200">
                                        <input
                                            type="checkbox"
                                            checked={item.done}
                                            onChange={(e) =>
                                                router.put(
                                                    page.tick.url({
                                                        employee: employee.id,
                                                        item: item.id,
                                                    }),
                                                    { done: e.target.checked },
                                                    { preserveScroll: true },
                                                )
                                            }
                                            className="mt-1 h-4 w-4 accent-violet-500"
                                        />
                                        <span>
                                            {item.title}
                                            {item.done && item.done_by && (
                                                <span className="block text-xs text-zinc-500">
                                                    Done by {item.done_by}
                                                </span>
                                            )}
                                        </span>
                                    </label>
                                </li>
                            ))}
                        </ul>
                    </div>

                    <div className={`${CARD} space-y-3`}>
                        <h2 className="text-lg font-bold text-white">Finish</h2>
                        {blockers.length > 0 && (
                            <ul className="list-disc space-y-1 pl-5 text-sm text-amber-300">
                                {blockers.map((blocker) => (
                                    <li key={blocker}>{blocker}</li>
                                ))}
                            </ul>
                        )}
                        {(errors.offboarding || errors.item) && (
                            <p className="text-sm text-red-400">
                                {errors.offboarding ?? errors.item}
                            </p>
                        )}
                        <div>
                            <label htmlFor="closing_note" className={LABEL}>
                                Closing note (optional)
                            </label>
                            <textarea
                                id="closing_note"
                                rows={2}
                                value={closingNote}
                                onChange={(e) => setClosingNote(e.target.value)}
                                className={INPUT}
                            />
                        </div>
                        <p className="text-xs text-zinc-500">
                            Finishing marks {employee.name} as left and switches
                            off their login straight away.
                        </p>
                        <div className="flex gap-3">
                            <button
                                type="button"
                                onClick={complete}
                                disabled={blockers.length > 0}
                                className={PRIMARY}
                            >
                                Finish: they have left
                            </button>
                            <button
                                type="button"
                                className={SECONDARY}
                                onClick={() =>
                                    router.post(
                                        page.cancel.url({
                                            employee: employee.id,
                                            offboarding: open.id,
                                        }),
                                        {},
                                        { preserveScroll: true },
                                    )
                                }
                            >
                                Cancel: they stay
                            </button>
                        </div>
                    </div>
                </>
            )}

            {history.length > 0 && (
                <div className={CARD}>
                    <h2 className="mb-2 text-lg font-bold text-white">
                        Earlier
                    </h2>
                    <ul className="space-y-1 text-sm text-zinc-300">
                        {history.map((record) => (
                            <li key={record.id}>
                                {TYPE_LABELS[record.type] ?? record.type} ·{' '}
                                <StatusChip status={record.status} /> · last day{' '}
                                {record.last_working_day}
                                {record.closing_note &&
                                    ` · ${record.closing_note}`}
                                {record.status_completed && (
                                    <Settlement
                                        employeeId={employee.id}
                                        record={record}
                                    />
                                )}
                            </li>
                        ))}
                    </ul>
                </div>
            )}

            <Link
                href={adminRoutes.employees.edit.url(employee.id)}
                className={QUIET}
            >
                ← Back to {employee.name}
            </Link>
        </div>
    );
}

Offboarding.layout = (page: ReactNode) => (
    <AdminLayout title="Leaving" showErrors>
        {page}
    </AdminLayout>
);
