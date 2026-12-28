import type { ReactNode } from 'react';
import { Link, router, useForm, usePage } from '@inertiajs/react';
import { useState } from 'react';
import { QUIET, QUIET_DANGER, QUIET_SMALL } from '@/cms-glass/buttons';
import GlassDate from '@/cms-glass/GlassDate';
import GlassSelect from '@/cms-glass/GlassSelect';
import AdminLayout from '@/components/Layout/AdminLayout';
import adminRoutes from '@/routes/admin';

const INPUT =
    'rounded-lg border border-white/8 bg-white/4 px-2 py-1.5 text-sm text-white outline-none focus:border-violet-500/50';
const CARD = 'rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-6';
const BUTTON =
    'rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-sm text-zinc-200 disabled:opacity-50';

interface Bill {
    id: string;
    vendor: string;
    bill_number: string | null;
    description: string;
    amount: string;
    outstanding: string;
    due_on: string | null;
    overdue: boolean;
    status: string;
    has_file: boolean;
}

interface Props {
    projects: { id: string; name: string }[];
    vendors: {
        id: number;
        name: string;
        contact: string | null;
        is_active: boolean;
    }[];
    bills: Bill[];
}

const routes = adminRoutes.expenses.vendors;

function BillRow({ bill }: { bill: Bill }) {
    const [amount, setAmount] = useState(bill.outstanding);
    const [method, setMethod] = useState('bank_transfer');

    return (
        <tr className="border-t border-white/5 align-middle">
            <td className="py-2">
                <strong>{bill.vendor}</strong>{' '}
                {bill.bill_number && `#${bill.bill_number}`}
                <p className="text-xs text-zinc-500">
                    {bill.description}
                    {bill.due_on && ` · due ${bill.due_on}`}
                </p>
                {bill.has_file && (
                    <a
                        href={routes.bills.file.url(bill.id)}
                        className={QUIET_SMALL}
                    >
                        Bill file
                    </a>
                )}
            </td>
            <td>{bill.amount}</td>
            <td className={bill.overdue ? 'text-red-400' : undefined}>
                {bill.outstanding}
                {bill.overdue && ' (overdue)'}
            </td>
            <td className="space-x-2 whitespace-nowrap">
                {bill.status !== 'paid' && (
                    <>
                        <input
                            aria-label={`Amount to pay ${bill.vendor}`}
                            type="number"
                            min="0.01"
                            step="0.01"
                            value={amount}
                            onChange={(e) => setAmount(e.target.value)}
                            className={`${INPUT} w-24`}
                        />
                        <GlassSelect
                            aria-label="Paid by"
                            value={method}
                            onChange={(e) => setMethod(e.target.value)}
                            className={INPUT}
                        >
                            <option value="bank_transfer">Bank</option>
                            <option value="cash">Cash</option>
                            <option value="other">Other</option>
                        </GlassSelect>
                        <button
                            type="button"
                            className={BUTTON}
                            onClick={() =>
                                router.post(
                                    routes.bills.pay.url(bill.id),
                                    {
                                        amount,
                                        method,
                                        paid_on: new Date()
                                            .toISOString()
                                            .slice(0, 10),
                                    },
                                    { preserveScroll: true },
                                )
                            }
                        >
                            Pay
                        </button>
                    </>
                )}
                {bill.status === 'unpaid' && (
                    <button
                        type="button"
                        className={QUIET_DANGER}
                        onClick={() =>
                            router.post(
                                routes.bills.void.url(bill.id),
                                {},
                                { preserveScroll: true },
                            )
                        }
                    >
                        Cancel bill
                    </button>
                )}
            </td>
        </tr>
    );
}

export default function Vendors({ projects, vendors, bills }: Props) {
    const [name, setName] = useState('');
    const form = useForm<{
        vendor_id: string;
        project_id: string;
        bill_number: string;
        description: string;
        amount: string;
        issued_on: string;
        due_on: string;
        file: File | null;
    }>({
        vendor_id: '',
        project_id: '',
        bill_number: '',
        description: '',
        amount: '',
        issued_on: new Date().toISOString().slice(0, 10),
        due_on: '',
        file: null,
    });
    const errors = usePage().props.errors as Record<string, string | undefined>;

    return (
        <div className="mx-auto max-w-5xl space-y-6">
            <h1 className="text-2xl font-bold text-white">Vendors and bills</h1>
            {(errors.amount || errors.due_on || errors.file) && (
                <p className="text-sm text-red-400">
                    {errors.amount ?? errors.due_on ?? errors.file}
                </p>
            )}

            <div className={CARD}>
                {bills.length === 0 ? (
                    <p className="text-sm text-zinc-400">No bills yet.</p>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm text-zinc-300">
                            <thead className="text-xs text-zinc-500">
                                <tr>
                                    <th className="py-2">Bill</th>
                                    <th>Amount</th>
                                    <th>Still owed</th>
                                    <th />
                                </tr>
                            </thead>
                            <tbody>
                                {bills.map((b) => (
                                    <BillRow
                                        key={`${b.id}-${b.outstanding}`}
                                        bill={b}
                                    />
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            <form
                onSubmit={(e) => {
                    e.preventDefault();
                    form.post(routes.bills.store.url(), {
                        preserveScroll: true,
                        forceFormData: true,
                        onSuccess: () =>
                            form.reset(
                                'bill_number',
                                'description',
                                'amount',
                                'due_on',
                                'file',
                            ),
                    });
                }}
                className={`${CARD} flex flex-wrap items-end gap-2`}
            >
                <h2 className="w-full text-lg font-bold text-white">
                    Record a bill
                </h2>
                <GlassSelect
                    aria-label="Vendor"
                    value={form.data.vendor_id}
                    onChange={(e) => form.setData('vendor_id', e.target.value)}
                    className={INPUT}
                >
                    <option value="">Vendor…</option>
                    {vendors
                        .filter((v) => v.is_active)
                        .map((v) => (
                            <option key={v.id} value={v.id}>
                                {v.name}
                            </option>
                        ))}
                </GlassSelect>
                <GlassSelect
                    aria-label="Project"
                    value={form.data.project_id}
                    onChange={(e) => form.setData('project_id', e.target.value)}
                    className={INPUT}
                >
                    <option value="">Not for a project</option>
                    {projects.map((p) => (
                        <option key={p.id} value={p.id}>
                            {p.name}
                        </option>
                    ))}
                </GlassSelect>
                <input
                    aria-label="Bill number"
                    placeholder="Their bill number"
                    value={form.data.bill_number}
                    onChange={(e) =>
                        form.setData('bill_number', e.target.value)
                    }
                    className={INPUT}
                />
                <input
                    aria-label="What it is for"
                    placeholder="What it is for"
                    value={form.data.description}
                    onChange={(e) =>
                        form.setData('description', e.target.value)
                    }
                    className={INPUT}
                />
                <input
                    aria-label="Bill amount"
                    placeholder="Amount"
                    type="number"
                    min="1"
                    step="0.01"
                    value={form.data.amount}
                    onChange={(e) => form.setData('amount', e.target.value)}
                    className={`${INPUT} w-28`}
                />
                <label className="text-xs text-zinc-400">
                    Bill date
                    <GlassDate
                        type="date"
                        value={form.data.issued_on}
                        onChange={(e) =>
                            form.setData('issued_on', e.target.value)
                        }
                        className={`${INPUT} mt-1 block`}
                    />
                </label>
                <label className="text-xs text-zinc-400">
                    Due date
                    <GlassDate
                        type="date"
                        value={form.data.due_on}
                        onChange={(e) => form.setData('due_on', e.target.value)}
                        className={`${INPUT} mt-1 block`}
                    />
                </label>
                <input
                    type="file"
                    aria-label="Bill file"
                    accept=".jpg,.jpeg,.png,.pdf"
                    onChange={(e) =>
                        form.setData('file', e.target.files?.[0] ?? null)
                    }
                    className="text-sm text-zinc-300"
                />
                <button
                    type="submit"
                    className={BUTTON}
                    disabled={
                        form.processing ||
                        !form.data.vendor_id ||
                        !form.data.description ||
                        !form.data.amount
                    }
                >
                    Save bill
                </button>
            </form>

            <div className={CARD}>
                <h2 className="mb-2 text-lg font-bold text-white">Vendors</h2>
                <ul className="mb-3 space-y-1 text-sm text-zinc-300">
                    {vendors.map((v) => (
                        <li key={v.id}>
                            {v.name}
                            {v.contact && ` · ${v.contact}`}
                        </li>
                    ))}
                </ul>
                <div className="flex gap-2">
                    <input
                        aria-label="New vendor"
                        placeholder="New vendor name"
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
                                routes.store.url(),
                                { name },
                                {
                                    preserveScroll: true,
                                    onSuccess: () => setName(''),
                                },
                            )
                        }
                    >
                        Add vendor
                    </button>
                </div>
            </div>

            <Link href={adminRoutes.expenses.index.url()} className={QUIET}>
                ← Staff expenses
            </Link>
        </div>
    );
}

Vendors.layout = (page: ReactNode) => (
    <AdminLayout title="Vendors">{page}</AdminLayout>
);
