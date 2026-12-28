import type { ReactNode } from 'react';
import { Link, router } from '@inertiajs/react';
import { useState } from 'react';
import GlassDate from '@/cms-glass/GlassDate';
import GlassSelect from '@/cms-glass/GlassSelect';
import { SaveAction } from '@/components/Admin/RowActions';
import AdminLayout from '@/components/Layout/AdminLayout';
import StatusChip from '@/components/UI/StatusChip';
import { ask } from '@/lib/ask';
import adminRoutes from '@/routes/admin';

const INPUT =
    'rounded-lg border border-white/8 bg-white/4 px-2 py-1.5 text-sm text-white outline-none focus:border-violet-500/50';
const CARD = 'rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-6';
const BUTTON =
    'rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-sm text-zinc-200 disabled:opacity-50';

interface Props {
    employees: {
        id: number;
        name: string;
        gross: string | null;
        since: string | null;
        pay_method: string | null;
        bank_name: string | null;
        has_account: boolean;
    }[];
    advances: {
        id: number;
        employee: string;
        amount: string;
        installment: string;
        remaining: string;
        status: string;
    }[];
    items: {
        id: number;
        employee: string;
        name: string;
        kind: string;
        amount: string;
        is_active: boolean;
    }[];
    runs: { id: number; period: string; status: string; count: number }[];
    suggested_period: string;
}

const routes = adminRoutes.payroll;

function SalaryRow({ e }: { e: Props['employees'][number] }) {
    const [bank, setBank] = useState(e.bank_name ?? '');
    const [account, setAccount] = useState('');
    const [gross, setGross] = useState(e.gross ?? '');
    const [method, setMethod] = useState(e.pay_method ?? 'bank');
    // Today on this computer: toISOString() would give yesterday for the first hours of the night.
    const [from, setFrom] = useState(new Date().toLocaleDateString('en-CA'));

    return (
        <tr className="block border-t border-white/5 py-3 md:table-row">
            <td className="block font-bold text-white md:table-cell md:font-normal md:text-inherit">
                {e.name}
            </td>
            <td className="block max-md:px-0 md:table-cell">
                {e.gross ? `${e.gross} BDT (since ${e.since})` : 'Not set'}
            </td>
            <td className="mt-2 block max-md:px-0 md:table-cell">
                <div className="flex flex-wrap items-center gap-2 md:flex-nowrap">
                    <input
                        aria-label={`New gross salary for ${e.name}`}
                        placeholder="New gross"
                        type="number"
                        min={0}
                        value={gross}
                        onChange={(ev) => setGross(ev.target.value)}
                        className={`${INPUT} w-28`}
                    />
                    <GlassSelect
                        aria-label="Pay method"
                        value={method}
                        onChange={(ev) => setMethod(ev.target.value)}
                        className={INPUT}
                    >
                        <option value="bank">Bank</option>
                        <option value="cash">Cash</option>
                        <option value="both">Both</option>
                    </GlassSelect>
                    <GlassDate
                        aria-label="Effective from"
                        title="Effective from"
                        type="date"
                        value={from}
                        onChange={(ev) => setFrom(ev.target.value)}
                        className={INPUT}
                    />
                    <SaveAction
                        label="Save"
                        type="button"
                        onClick={() =>
                            router.post(
                                routes.salary.url(e.id),
                                {
                                    gross,
                                    pay_method: method,
                                    effective_from: from,
                                },
                                { preserveScroll: true },
                            )
                        }
                        disabled={!gross}
                    />
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2 md:flex-nowrap">
                    <input
                        aria-label={`Bank for ${e.name}`}
                        placeholder="Bank"
                        value={bank}
                        onChange={(ev) => setBank(ev.target.value)}
                        className={`${INPUT} w-32`}
                    />
                    <input
                        aria-label={`Account number for ${e.name}`}
                        placeholder={
                            e.has_account
                                ? 'Account saved (type to change)'
                                : 'Account number'
                        }
                        value={account}
                        onChange={(ev) => setAccount(ev.target.value)}
                        className={`${INPUT} w-44`}
                    />
                    <button
                        type="button"
                        className={BUTTON}
                        onClick={() =>
                            router.put(
                                routes.bank.url(e.id),
                                {
                                    bank_name: bank,
                                    ...(account
                                        ? { bank_account_number: account }
                                        : {}),
                                },
                                { preserveScroll: true },
                            )
                        }
                    >
                        Save bank
                    </button>
                </div>
            </td>
        </tr>
    );
}

export default function PayrollIndex({
    employees,
    advances,
    items,
    runs,
    suggested_period,
}: Props) {
    const [period, setPeriod] = useState(suggested_period);
    const [bonus, setBonus] = useState(false);
    // While one of these is on its way, a second press would record it twice.
    const [busy, setBusy] = useState(false);
    const once = {
        onStart: () => setBusy(true),
        onFinish: () => setBusy(false),
    };
    const [adv, setAdv] = useState({
        employee_id: '',
        amount: '',
        installment: '',
    });
    const [item, setItem] = useState({
        employee_id: '',
        name: '',
        kind: 'allowance',
        amount: '',
    });

    const stopAdvance = async (a: Props['advances'][number]) => {
        if (
            await ask(`Stop this advance for ${a.employee}?`, {
                detail: `No more instalments will be taken (${a.remaining} BDT left). Payrolls not yet sent for approval are worked out again. If the amount was wrong, record it again afterwards.`,
                yes: 'Stop the advance',
                no: 'Go back',
                danger: true,
            })
        ) {
            router.post(
                routes.advances.stop.url(a.id),
                {},
                { preserveScroll: true },
            );
        }
    };

    return (
        <div className="mx-auto max-w-5xl space-y-6">
            <h1 className="text-2xl font-bold text-white">Payroll</h1>

            <div className={CARD}>
                <h2 className="mb-2 text-lg font-bold text-white">
                    Payroll runs
                </h2>
                <ul className="mb-3 space-y-1 text-sm text-zinc-300">
                    {runs.length === 0 && (
                        <li className="text-sm text-zinc-500">
                            No payroll runs yet.
                        </li>
                    )}
                    {runs.map((r) => (
                        <li key={r.id}>
                            <Link
                                href={routes.show.url(r.id)}
                                className="font-bold text-cyan-300"
                            >
                                {r.period}
                            </Link>{' '}
                            · {r.count} payslips ·{' '}
                            <StatusChip status={r.status} />
                        </li>
                    ))}
                </ul>
                <div className="flex flex-wrap items-center gap-2">
                    <GlassDate
                        aria-label="Month to pay"
                        type="month"
                        value={period}
                        onChange={(e) => setPeriod(e.target.value)}
                        className={INPUT}
                    />
                    <label className="flex items-center gap-1 text-sm text-zinc-300">
                        <input
                            type="checkbox"
                            checked={bonus}
                            onChange={(e) => setBonus(e.target.checked)}
                        />
                        Festival bonus (the share and months set for each
                        employment type)
                    </label>
                    <button
                        type="button"
                        className={BUTTON}
                        disabled={busy}
                        onClick={() =>
                            router.post(
                                routes.generate.url(),
                                { period, festival_bonus: bonus },
                                once,
                            )
                        }
                    >
                        Work out payslips
                    </button>
                </div>
            </div>

            <div className={CARD}>
                <h2 className="mb-2 text-lg font-bold text-white">
                    Salaries (BDT, gross)
                </h2>
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm text-zinc-300">
                        <tbody>
                            {employees.length === 0 && (
                                <tr>
                                    <td className="py-3 text-zinc-500">
                                        No staff salaries to show yet.
                                    </td>
                                </tr>
                            )}
                            {employees.map((e) => (
                                <SalaryRow key={`${e.id}-${e.gross}`} e={e} />
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            <div className={CARD}>
                <h2 className="mb-1 text-lg font-bold text-white">
                    Salary advances
                </h2>
                <p className="mb-3 text-sm text-zinc-400">
                    Taken back in monthly instalments from the payslip.
                </p>
                <ul className="mb-3 space-y-1 text-sm text-zinc-300">
                    {advances.map((a) => (
                        <li key={a.id}>
                            {a.employee}: {a.amount} BDT, {a.installment} a
                            month, {a.remaining} left{' '}
                            <StatusChip status={a.status} />
                            {a.status === 'active' && (
                                <button
                                    type="button"
                                    aria-label={`Stop the advance of ${a.amount} BDT for ${a.employee}`}
                                    className={`${BUTTON} ml-2`}
                                    onClick={() => stopAdvance(a)}
                                >
                                    Stop
                                </button>
                            )}
                        </li>
                    ))}
                </ul>
                <div className="flex flex-wrap gap-2">
                    <GlassSelect
                        aria-label="Employee for advance"
                        value={adv.employee_id}
                        onChange={(e) =>
                            setAdv({ ...adv, employee_id: e.target.value })
                        }
                        className={INPUT}
                    >
                        <option value="">Employee…</option>
                        {employees.map((e) => (
                            <option key={e.id} value={e.id}>
                                {e.name}
                            </option>
                        ))}
                    </GlassSelect>
                    <input
                        aria-label="Advance amount"
                        placeholder="Amount"
                        type="number"
                        min={1}
                        value={adv.amount}
                        onChange={(e) =>
                            setAdv({ ...adv, amount: e.target.value })
                        }
                        className={`${INPUT} w-28`}
                    />
                    <input
                        aria-label="Monthly instalment"
                        placeholder="Per month"
                        type="number"
                        min={1}
                        value={adv.installment}
                        onChange={(e) =>
                            setAdv({ ...adv, installment: e.target.value })
                        }
                        className={`${INPUT} w-28`}
                    />
                    <button
                        type="button"
                        className={BUTTON}
                        disabled={
                            busy ||
                            !adv.employee_id ||
                            !adv.amount ||
                            !adv.installment
                        }
                        onClick={() =>
                            router.post(routes.advances.store.url(), adv, {
                                ...once,
                                preserveScroll: true,
                                onSuccess: () =>
                                    setAdv({
                                        employee_id: '',
                                        amount: '',
                                        installment: '',
                                    }),
                            })
                        }
                    >
                        Record advance
                    </button>
                </div>
            </div>

            <div className={CARD}>
                <h2 className="mb-1 text-lg font-bold text-white">
                    Allowances and deductions
                </h2>
                <p className="mb-3 text-sm text-zinc-400">
                    Added to or taken from this person&apos;s pay every month
                    while active.
                </p>
                <ul className="mb-3 space-y-1 text-sm text-zinc-300">
                    {items.map((i) => (
                        <li key={i.id} className="flex items-center gap-3">
                            <span className="flex-1">
                                {i.employee}: {i.name} ({i.kind}) {i.amount}
                            </span>
                            <label className="flex items-center gap-1 text-xs">
                                <input
                                    type="checkbox"
                                    checked={i.is_active}
                                    onChange={() =>
                                        router.post(
                                            routes.items.toggle.url(i.id),
                                            {},
                                            { preserveScroll: true },
                                        )
                                    }
                                />
                                Active
                            </label>
                        </li>
                    ))}
                </ul>
                <div className="flex flex-wrap gap-2">
                    <GlassSelect
                        aria-label="Employee"
                        value={item.employee_id}
                        onChange={(e) =>
                            setItem({ ...item, employee_id: e.target.value })
                        }
                        className={INPUT}
                    >
                        <option value="">Employee…</option>
                        {employees.map((e) => (
                            <option key={e.id} value={e.id}>
                                {e.name}
                            </option>
                        ))}
                    </GlassSelect>
                    <input
                        aria-label="Item name"
                        placeholder="Name (for example Transport)"
                        value={item.name}
                        onChange={(e) =>
                            setItem({ ...item, name: e.target.value })
                        }
                        className={INPUT}
                    />
                    <GlassSelect
                        aria-label="Kind"
                        value={item.kind}
                        onChange={(e) =>
                            setItem({ ...item, kind: e.target.value })
                        }
                        className={INPUT}
                    >
                        <option value="allowance">Allowance (added)</option>
                        <option value="deduction">Deduction (taken)</option>
                    </GlassSelect>
                    <input
                        aria-label="Amount"
                        type="number"
                        min={0}
                        value={item.amount}
                        onChange={(e) =>
                            setItem({ ...item, amount: e.target.value })
                        }
                        className={`${INPUT} w-28`}
                    />
                    <button
                        type="button"
                        className={BUTTON}
                        disabled={
                            busy ||
                            !item.employee_id ||
                            !item.name ||
                            !item.amount
                        }
                        onClick={() =>
                            router.post(routes.items.store.url(), item, {
                                ...once,
                                preserveScroll: true,
                                onSuccess: () =>
                                    setItem({
                                        employee_id: '',
                                        name: '',
                                        kind: 'allowance',
                                        amount: '',
                                    }),
                            })
                        }
                    >
                        Add
                    </button>
                </div>
            </div>
        </div>
    );
}

PayrollIndex.layout = (page: ReactNode) => (
    <AdminLayout title="Payroll" showErrors>
        {page}
    </AdminLayout>
);
