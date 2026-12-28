import type { ReactNode } from 'react';
import { Link, router } from '@inertiajs/react';
import { useState } from 'react';
import { QUIET, QUIET_SMALL } from '@/cms-glass/buttons';
import GlassDate from '@/cms-glass/GlassDate';
import AdminLayout from '@/components/Layout/AdminLayout';
import { ask, askWhy } from '@/lib/ask';
import adminRoutes from '@/routes/admin';

const INPUT =
    'rounded-lg border border-white/8 bg-white/4 px-2 py-1.5 text-sm text-white outline-none focus:border-violet-500/50';
const CARD = 'rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-6';
const BUTTON =
    'rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-sm text-zinc-200';

interface Row {
    code: string;
    name: string;
    amount: string;
}

interface Props {
    lock?: Lock;
    from: string;
    to: string;
    report: {
        profit_and_loss: {
            income: Row[];
            expenses: Row[];
            total_income: string;
            total_expenses: string;
            profit: string;
        };
        balance_sheet: {
            assets: Row[];
            liabilities: Row[];
            equity: Row[];
            earnings: string;
            total_assets: string;
            total_liabilities_and_equity: string;
        };
        trial_balance: {
            code: string;
            name: string;
            debit: string;
            credit: string;
        }[];
    };
}

const routes = adminRoutes.accounting;

function Block({
    title,
    rows,
    total,
}: {
    title: string;
    rows: Row[];
    total?: string;
}) {
    return (
        <div className="mb-3">
            <p className="font-bold text-white">{title}</p>
            {rows.map((r) => (
                <p key={r.code} className="flex justify-between">
                    <span>
                        {r.code} {r.name}
                    </span>
                    <span>{r.amount}</span>
                </p>
            ))}
            {total !== undefined && (
                <p className="flex justify-between border-t border-white/10 font-bold">
                    <span>Total</span>
                    <span>{total}</span>
                </p>
            )}
        </div>
    );
}

interface Lock {
    through: string | null;
    history: {
        through: string | null;
        by: string;
        reason: string | null;
        at: string;
    }[];
    year_end: string;
    is_mother: boolean;
    /** The accountant has not signed off the chart and statements yet, and closing needs it. */
    signoff_blocks?: boolean;
}

function YearClose({ lock }: { lock?: Lock }) {
    const [reason, setReason] = useState('');

    if (!lock) {
        return null;
    }

    return (
        <p className="flex flex-wrap items-center gap-2 text-sm text-zinc-400">
            {lock.through
                ? `Closed through ${lock.through}. `
                : 'No year closed. '}
            <button
                type="button"
                className={QUIET_SMALL}
                onClick={async () => {
                    if (
                        !(await ask(
                            `Close the books through ${lock.year_end}?`,
                            {
                                detail: 'Nothing can then be posted on or before that date.',
                                yes: 'Close the books',
                            },
                        ))
                    ) {
                        return;
                    }

                    // the accountant has not signed off: only the mother admin can close, with a reason
                    const override = lock.signoff_blocks
                        ? await askWhy('Why close the year anyway?', {
                              detail: 'The accountant has not signed off the chart of accounts and the statements.',
                              yes: 'Close the books',
                          })
                        : undefined;

                    if (lock.signoff_blocks && !override) {
                        return;
                    }

                    router.post(
                        '/admin/accounting/close-year',
                        { through: lock.year_end, override_reason: override },
                        { preserveScroll: true },
                    );
                }}
            >
                Close through {lock.year_end}
            </button>
            {lock.is_mother && lock.through && (
                <>
                    {' '}
                    <input
                        aria-label="Why reopen"
                        placeholder="Reason to reopen"
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        className="rounded border border-white/10 bg-transparent px-2"
                    />
                    <button
                        type="button"
                        disabled={!reason}
                        className={`${QUIET_SMALL} ml-1`}
                        onClick={() =>
                            router.post(
                                '/admin/accounting/reopen-books',
                                { reason },
                                { preserveScroll: true },
                            )
                        }
                    >
                        Reopen
                    </button>
                </>
            )}
        </p>
    );
}

export default function AccountingIndex({ from, to, report, lock }: Props) {
    const { profit_and_loss: pl, balance_sheet: bs, trial_balance } = report;
    const reload = (query: { from: string; to: string }) =>
        router.get(routes.index.url({ query }), {}, { preserveScroll: true });

    return (
        <div className="mx-auto max-w-5xl space-y-6 text-sm text-zinc-300">
            <div className="flex flex-wrap items-center gap-3">
                <h1 className="mr-auto text-2xl font-bold text-white">
                    Accounting (BDT)
                </h1>
                <label>
                    From
                    <GlassDate
                        type="date"
                        defaultValue={from}
                        onBlur={(e) =>
                            e.target.value !== from &&
                            reload({ from: e.target.value, to })
                        }
                        className={`${INPUT} ml-2`}
                    />
                </label>
                <label>
                    To
                    <GlassDate
                        type="date"
                        defaultValue={to}
                        onBlur={(e) =>
                            e.target.value !== to &&
                            reload({ from, to: e.target.value })
                        }
                        className={`${INPUT} ml-2`}
                    />
                </label>
                <button
                    type="button"
                    className={BUTTON}
                    onClick={() =>
                        router.post(
                            routes.sync.url(),
                            {},
                            { preserveScroll: true },
                        )
                    }
                >
                    Post new records
                </button>
                <a
                    href={routes.journal.export.url({ query: { from, to } })}
                    className={QUIET}
                >
                    Export CSV
                </a>
            </div>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                <Link href="/admin/accounting/review" className={QUIET}>
                    Accountant review →
                </Link>
                <Link href="/admin/accounting/profit" className={QUIET}>
                    Profit by… →
                </Link>
                <Link href={routes.bank.index.url()} className={QUIET}>
                    Bank →
                </Link>
                <Link href={routes.journal.url()} className={QUIET}>
                    Journal and accounts →
                </Link>
            </div>
            <YearClose lock={lock} />
            <p className="text-xs text-zinc-500">
                Starting chart of accounts: have your accountant review it.
                Website shop orders and foreign-currency invoice payments are
                not posted automatically.
            </p>

            <div className="grid gap-6 md:grid-cols-2">
                <div className={CARD}>
                    <h2 className="mb-3 text-lg font-bold text-white">
                        Profit and loss
                    </h2>
                    <Block
                        title="Income"
                        rows={pl.income}
                        total={pl.total_income}
                    />
                    <Block
                        title="Expenses"
                        rows={pl.expenses}
                        total={pl.total_expenses}
                    />
                    <p className="flex justify-between text-base font-bold text-white">
                        <span>Profit</span>
                        <span>{pl.profit}</span>
                    </p>
                </div>

                <div className={CARD}>
                    <h2 className="mb-3 text-lg font-bold text-white">
                        Balance sheet on {to}
                    </h2>
                    <Block
                        title="Assets"
                        rows={bs.assets}
                        total={bs.total_assets}
                    />
                    <Block title="Liabilities" rows={bs.liabilities} />
                    <Block title="Equity" rows={bs.equity} />
                    <p className="flex justify-between">
                        <span>Earnings to date</span>
                        <span>{bs.earnings}</span>
                    </p>
                    <p className="flex justify-between border-t border-white/10 font-bold">
                        <span>Liabilities and equity</span>
                        <span>{bs.total_liabilities_and_equity}</span>
                    </p>
                </div>
            </div>

            <div className={CARD}>
                <h2 className="mb-3 text-lg font-bold text-white">
                    Trial balance
                </h2>
                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead className="text-xs text-zinc-500">
                            <tr>
                                <th>Account</th>
                                <th className="text-right">Debit</th>
                                <th className="text-right">Credit</th>
                            </tr>
                        </thead>
                        <tbody>
                            {trial_balance.map((r) => (
                                <tr
                                    key={r.code}
                                    className="border-t border-white/5"
                                >
                                    <td className="py-1">
                                        {r.code} {r.name}
                                    </td>
                                    <td className="text-right">{r.debit}</td>
                                    <td className="text-right">{r.credit}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}

AccountingIndex.layout = (page: ReactNode) => (
    <AdminLayout title="Accounting">{page}</AdminLayout>
);
