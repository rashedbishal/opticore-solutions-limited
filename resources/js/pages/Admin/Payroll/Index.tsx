import type { ReactNode } from 'react';
import { Link, router } from '@inertiajs/react';
import { useState } from 'react';
import AdminLayout from '@/components/Layout/AdminLayout';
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
    const [gross, setGross] = useState(e.gross ?? '');
    const [method, setMethod] = useState(e.pay_method ?? 'bank');
    const [from, setFrom] = useState(new Date().toISOString().slice(0, 10));

    return (
        <tr className="border-t border-white/5">
            <td className="py-2">{e.name}</td>
            <td>{e.gross ? `${e.gross} BDT (since ${e.since})` : 'Not set'}</td>
            <td className="space-x-2 whitespace-nowrap">
                <input
                    aria-label={`New gross salary for ${e.name}`}
                    type="number"
                    min={0}
                    value={gross}
                    onChange={(ev) => setGross(ev.target.value)}
                    className={`${INPUT} w-28`}
                />
                <select
                    aria-label="Pay method"
                    value={method}
                    onChange={(ev) => setMethod(ev.target.value)}
                    className={INPUT}
                >
                    <option value="bank">Bank</option>
                    <option value="cash">Cash</option>
                    <option value="both">Both</option>
                </select>
                <input
                    aria-label="Effective from"
                    type="date"
                    value={from}
                    onChange={(ev) => setFrom(ev.target.value)}
                    className={INPUT}
                />
                <button
                    type="button"
                    className={BUTTON}
                    disabled={!gross}
                    onClick={() =>
                        router.post(
                            routes.salary.url(e.id),
                            { gross, pay_method: method, effective_from: from },
                            { preserveScroll: true },
                        )
                    }
                >
                    Save
                </button>
            </td>
        </tr>
    );
}

export default function PayrollIndex({
    employees,
    items,
    runs,
    suggested_period,
}: Props) {
    const [period, setPeriod] = useState(suggested_period);
    const [item, setItem] = useState({
        employee_id: '',
        name: '',
        kind: 'allowance',
        amount: '',
    });

    return (
        <div className="mx-auto max-w-5xl space-y-6">
            <h1 className="text-2xl font-bold text-white">Payroll</h1>

            <div className={CARD}>
                <h2 className="mb-2 text-lg font-bold text-white">
                    Payroll runs
                </h2>
                <ul className="mb-3 space-y-1 text-sm text-zinc-300">
                    {runs.map((r) => (
                        <li key={r.id}>
                            <Link
                                href={routes.show.url(r.id)}
                                className="font-bold text-cyan-300"
                            >
                                {r.period}
                            </Link>{' '}
                            · {r.count} payslips · {r.status}
                        </li>
                    ))}
                </ul>
                <div className="flex items-center gap-2">
                    <input
                        aria-label="Month to pay"
                        type="month"
                        value={period}
                        onChange={(e) => setPeriod(e.target.value)}
                        className={INPUT}
                    />
                    <button
                        type="button"
                        className={BUTTON}
                        onClick={() =>
                            router.post(routes.generate.url(), { period })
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
                <table className="w-full text-left text-sm text-zinc-300">
                    <tbody>
                        {employees.map((e) => (
                            <SalaryRow key={`${e.id}-${e.gross}`} e={e} />
                        ))}
                    </tbody>
                </table>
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
                    <select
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
                    </select>
                    <input
                        aria-label="Item name"
                        placeholder="Name (for example Transport)"
                        value={item.name}
                        onChange={(e) =>
                            setItem({ ...item, name: e.target.value })
                        }
                        className={INPUT}
                    />
                    <select
                        aria-label="Kind"
                        value={item.kind}
                        onChange={(e) =>
                            setItem({ ...item, kind: e.target.value })
                        }
                        className={INPUT}
                    >
                        <option value="allowance">Allowance (added)</option>
                        <option value="deduction">Deduction (taken)</option>
                    </select>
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
                            !item.employee_id || !item.name || !item.amount
                        }
                        onClick={() =>
                            router.post(routes.items.store.url(), item, {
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
    <AdminLayout title="Payroll">{page}</AdminLayout>
);
