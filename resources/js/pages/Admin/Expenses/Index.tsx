import type { ReactNode } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import { useState } from 'react';
import AdminLayout from '@/components/Layout/AdminLayout';
import StatusChip from '@/components/UI/StatusChip';
import adminRoutes from '@/routes/admin';

const INPUT =
    'rounded-lg border border-white/8 bg-white/4 px-2 py-1.5 text-sm text-white outline-none focus:border-violet-500/50';
const CARD = 'rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-6';
const BUTTON =
    'rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-sm text-zinc-200 disabled:opacity-50';

interface Props {
    categories: { id: number; name: string; is_active: boolean }[];
    expenses: {
        id: string;
        reference: string;
        employee: string;
        category: string;
        amount: string;
        spent_on: string;
        description: string;
        status: string;
        has_receipt: boolean;
        duplicate_warning: string | null;
        over_budget_warning?: string | null;
        can_decide: boolean;
    }[];
}

const routes = adminRoutes.expenses;

export default function ExpensesIndex({ categories, expenses }: Props) {
    const [name, setName] = useState('');
    // claims the approver chose to approve above the project budget
    const [above, setAbove] = useState<Record<string, boolean>>({});
    const errors = usePage().props.errors as Record<string, string | undefined>;

    return (
        <div className="mx-auto max-w-5xl space-y-6">
            <div className="flex items-center justify-between">
                <h1 className="text-2xl font-bold text-white">Expenses</h1>
                <Link
                    href={routes.pettyCash.index.url()}
                    className="mr-4 ml-auto text-sm text-cyan-300"
                >
                    Petty cash →
                </Link>
                <Link
                    href={routes.vendors.index.url()}
                    className="text-sm text-cyan-300"
                >
                    Vendors and bills →
                </Link>
            </div>
            {errors.expense && (
                <p className="text-sm text-red-400">{errors.expense}</p>
            )}

            <div className={CARD}>
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm text-zinc-300">
                        <thead className="text-xs text-zinc-500">
                            <tr>
                                <th className="py-2">Claim</th>
                                <th>Amount</th>
                                <th>Status</th>
                                <th />
                            </tr>
                        </thead>
                        <tbody>
                            {expenses.map((e) => (
                                <tr
                                    key={e.id}
                                    className="border-t border-white/5 align-middle"
                                >
                                    <td className="py-2">
                                        <strong>{e.reference}</strong>{' '}
                                        {e.employee}
                                        <p className="text-xs text-zinc-500">
                                            {e.category} · {e.spent_on} ·{' '}
                                            {e.description}
                                        </p>
                                        {e.duplicate_warning && (
                                            <p className="text-xs text-amber-300">
                                                {e.duplicate_warning}
                                            </p>
                                        )}
                                        {e.over_budget_warning && (
                                            <p className="text-xs text-red-300">
                                                {e.over_budget_warning}
                                            </p>
                                        )}
                                        {e.has_receipt && (
                                            <a
                                                href={routes.receipt.url(e.id)}
                                                className="text-xs text-cyan-300"
                                            >
                                                Receipt
                                            </a>
                                        )}
                                    </td>
                                    <td>{e.amount}</td>
                                    <td>
                                        <StatusChip status={e.status} />
                                    </td>
                                    <td className="space-x-2 whitespace-nowrap">
                                        {e.can_decide &&
                                            e.over_budget_warning && (
                                                <label className="mr-2 text-xs">
                                                    <input
                                                        type="checkbox"
                                                        checked={!!above[e.id]}
                                                        onChange={(ev) =>
                                                            setAbove({
                                                                ...above,
                                                                [e.id]: ev
                                                                    .target
                                                                    .checked,
                                                            })
                                                        }
                                                    />{' '}
                                                    Approve above budget
                                                </label>
                                            )}
                                        {e.can_decide &&
                                            [true, false].map((approve) => (
                                                <button
                                                    key={String(approve)}
                                                    type="button"
                                                    className={BUTTON}
                                                    onClick={() =>
                                                        router.post(
                                                            routes.decide.url(
                                                                e.id,
                                                            ),
                                                            {
                                                                approve,
                                                                above_budget:
                                                                    !!above[
                                                                        e.id
                                                                    ],
                                                            },
                                                            {
                                                                preserveScroll: true,
                                                            },
                                                        )
                                                    }
                                                >
                                                    {approve
                                                        ? 'Approve'
                                                        : 'Reject'}
                                                </button>
                                            ))}
                                        {e.status === 'approved' && (
                                            <button
                                                type="button"
                                                className={BUTTON}
                                                onClick={() =>
                                                    router.post(
                                                        routes.reimburse.url(
                                                            e.id,
                                                        ),
                                                        {},
                                                        {
                                                            preserveScroll: true,
                                                        },
                                                    )
                                                }
                                            >
                                                Mark paid back
                                            </button>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            <div className={CARD}>
                <h2 className="mb-2 text-lg font-bold text-white">
                    Categories
                </h2>
                <p className="mb-2 text-sm text-zinc-400">
                    {categories.map((c) => c.name).join(', ')}
                </p>
                <div className="flex gap-2">
                    <input
                        aria-label="New category"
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
                                routes.categories.store.url(),
                                { name },
                                {
                                    preserveScroll: true,
                                    onSuccess: () => setName(''),
                                },
                            )
                        }
                    >
                        Add category
                    </button>
                </div>
            </div>
        </div>
    );
}

ExpensesIndex.layout = (page: ReactNode) => (
    <AdminLayout title="Expenses">{page}</AdminLayout>
);
