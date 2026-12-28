import type { ReactNode } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import { useState } from 'react';
import { QUIET } from '@/cms-glass/buttons';
import AdminLayout from '@/components/Layout/AdminLayout';
import StatusChip from '@/components/UI/StatusChip';
import adminRoutes from '@/routes/admin';

const CARD = 'rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-6';
const BUTTON =
    'rounded-lg border border-white/10 bg-white/[0.04] px-4 py-2 text-sm text-zinc-200 disabled:opacity-50';

interface Props {
    run: {
        id: number;
        period: string;
        status: string;
        can_decide: boolean;
        awaiting: boolean;
        reopen_waiting: boolean;
        can_decide_reopen: boolean;
    };
    payslips: {
        id: number;
        employee: string;
        gross: string;
        absent: string;
        net: string;
        pay_method: string;
        cash_paid?: boolean;
        lines: { label: string; amount: string }[];
    }[];
    totals: { net: string; bank: string; cash: string };
}

const routes = adminRoutes.payroll;

function Adjust({ runId, payslipId }: { runId: number; payslipId: number }) {
    const [label, setLabel] = useState('');
    const [amount, setAmount] = useState('');
    // A second press while the first is on its way would add the amount twice.
    const [busy, setBusy] = useState(false);
    const field =
        'rounded-lg border border-white/8 bg-white/4 px-2 py-1 text-xs text-white';

    return (
        <div className="mt-1 flex flex-wrap items-center gap-2">
            <input
                aria-label="What the one-off is for"
                placeholder="One-off for…"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                className={field}
            />
            <input
                aria-label="One-off amount, negative to deduct"
                placeholder="+/- amount"
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className={`${field} w-32`}
            />
            <button
                type="button"
                className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-semibold disabled:opacity-40"
                disabled={busy || !label || !amount}
                onClick={() =>
                    router.post(
                        routes.adjust.url({ run: runId, payslip: payslipId }),
                        { label, amount },
                        {
                            preserveScroll: true,
                            onStart: () => setBusy(true),
                            onFinish: () => setBusy(false),
                            onSuccess: () => {
                                setLabel('');
                                setAmount('');
                            },
                        },
                    )
                }
            >
                Add
            </button>
        </div>
    );
}

export default function Run({ run, payslips, totals }: Props) {
    const errors = usePage().props.errors as Record<string, string | undefined>;
    const [reason, setReason] = useState('');
    const post = (url: string, data: Record<string, unknown> = {}) =>
        router.post(url, data as Record<string, never>, {
            preserveScroll: true,
        });

    return (
        <div className="mx-auto max-w-4xl space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-white">
                    Payroll {run.period}
                </h1>
                <p className="flex flex-wrap items-center gap-2 text-sm text-zinc-400">
                    <StatusChip status={run.status} />
                    {run.awaiting && ' · waiting for approval'}
                </p>
            </div>

            <div
                className={`${CARD} flex flex-wrap items-center gap-3 text-sm text-zinc-300`}
            >
                <span>
                    Total to pay: <strong>{totals.net}</strong> (bank/both{' '}
                    {totals.bank}, cash {totals.cash})
                </span>
                {run.status === 'draft' && !run.awaiting && (
                    <button
                        type="button"
                        className={BUTTON}
                        onClick={() => post(routes.approval.url(run.id))}
                    >
                        Send for approval
                    </button>
                )}
                {run.can_decide &&
                    [true, false].map((approve) => (
                        <button
                            key={String(approve)}
                            type="button"
                            className={BUTTON}
                            onClick={() =>
                                post(routes.decide.url(run.id), { approve })
                            }
                        >
                            {approve ? 'Approve payroll' : 'Reject'}
                        </button>
                    ))}
                {['approved', 'paid'].includes(run.status) && (
                    <a href={routes.bankList.url(run.id)} className={BUTTON}>
                        Bank list (CSV)
                    </a>
                )}
                {run.status === 'approved' && (
                    <button
                        type="button"
                        className={BUTTON}
                        onClick={() => post(routes.paid.url(run.id))}
                    >
                        Mark as paid
                    </button>
                )}
                {errors.run && (
                    <span className="text-red-400">{errors.run}</span>
                )}
            </div>

            {run.status === 'paid' && (
                <div
                    className={`${CARD} flex flex-wrap items-center gap-3 text-sm text-zinc-300`}
                >
                    {run.reopen_waiting ? (
                        <>
                            <span>
                                A request to reopen is waiting for approval.
                            </span>
                            {run.can_decide_reopen &&
                                [true, false].map((approve) => (
                                    <button
                                        key={String(approve)}
                                        type="button"
                                        className={BUTTON}
                                        onClick={() =>
                                            post(
                                                routes.reopen.decide.url(
                                                    run.id,
                                                ),
                                                { approve },
                                            )
                                        }
                                    >
                                        {approve ? 'Reopen it' : 'Keep it paid'}
                                    </button>
                                ))}
                        </>
                    ) : (
                        <>
                            <input
                                aria-label="Why reopen"
                                placeholder="Something wrong? Say why"
                                value={reason}
                                onChange={(e) => setReason(e.target.value)}
                                className="w-72 rounded-lg border border-white/8 bg-white/4 px-3 py-2 text-white"
                            />
                            <button
                                type="button"
                                className={BUTTON}
                                disabled={!reason}
                                onClick={() =>
                                    post(routes.reopen.url(run.id), { reason })
                                }
                            >
                                Ask to reopen
                            </button>
                        </>
                    )}
                </div>
            )}

            <div className={CARD}>
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm text-zinc-300">
                        <thead className="text-xs text-zinc-500">
                            <tr>
                                <th className="py-2">Employee</th>
                                <th>Gross</th>
                                <th>Unpaid days</th>
                                <th>Net</th>
                                <th>Paid by</th>
                            </tr>
                        </thead>
                        <tbody>
                            {payslips.map((p) => (
                                <tr
                                    key={p.id}
                                    className="border-t border-white/5 align-top"
                                >
                                    <td className="py-2">
                                        {p.employee}
                                        <ul className="text-xs text-zinc-500">
                                            {p.lines.map((l) => (
                                                <li key={l.label}>
                                                    {l.label}: {l.amount}
                                                </li>
                                            ))}
                                        </ul>
                                        {run.status === 'draft' &&
                                            !run.awaiting && (
                                                <Adjust
                                                    runId={run.id}
                                                    payslipId={p.id}
                                                />
                                            )}
                                    </td>
                                    <td>{p.gross}</td>
                                    <td>{p.absent}</td>
                                    <td className="font-bold">{p.net}</td>
                                    <td>
                                        {p.pay_method}
                                        {run.status === 'paid' &&
                                            p.pay_method !== 'bank' && (
                                                <label className="flex items-center gap-1 text-xs">
                                                    <input
                                                        type="checkbox"
                                                        checked={!!p.cash_paid}
                                                        onChange={() =>
                                                            post(
                                                                routes.cash.url(
                                                                    {
                                                                        run: run.id,
                                                                        payslip:
                                                                            p.id,
                                                                    },
                                                                ),
                                                            )
                                                        }
                                                    />
                                                    Cash handed over
                                                </label>
                                            )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            <Link href={routes.index.url()} className={QUIET}>
                ← Payroll
            </Link>
        </div>
    );
}

Run.layout = (page: ReactNode) => (
    <AdminLayout title="Payroll run" showErrors>
        {page}
    </AdminLayout>
);
