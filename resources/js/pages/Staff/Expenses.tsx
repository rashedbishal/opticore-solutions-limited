import type { ReactNode } from 'react';
import { Head, router, useForm, usePage } from '@inertiajs/react';
import { useState } from 'react';
import { QUIET_SMALL } from '@/cms-glass/buttons';
import GlassDate from '@/cms-glass/GlassDate';
import GlassSelect from '@/cms-glass/GlassSelect';
import StaffLayout from '@/components/Layout/StaffLayout';
import StatusChip from '@/components/UI/StatusChip';
import { money } from '@/lib/money';

interface Expense {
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
}

interface Props {
    projects: { id: string; name: string }[];
    categories: { id: number; name: string }[];
    receipt_over: number;
    mine: Expense[];
    to_decide: Expense[];
}

const INPUT =
    'w-full rounded-xl border border-theme bg-theme-surface px-3 py-2 text-sm';

export default function StaffExpenses({
    projects,
    categories,
    receipt_over,
    mine,
    to_decide,
}: Props) {
    const form = useForm<{
        expense_category_id: string;
        amount: string;
        spent_on: string;
        description: string;
        receipt: File | null;
        project_id: string;
    }>({
        expense_category_id: categories[0] ? String(categories[0].id) : '',
        amount: '',
        spent_on: '',
        description: '',
        receipt: null,
        project_id: '',
    });
    const errors = usePage().props.errors as Record<string, string | undefined>;
    // claims the approver chose to approve above the project budget
    const [above, setAbove] = useState<Record<string, boolean>>({});

    return (
        <>
            <Head title="My expenses" />
            <h1 className="text-3xl font-black">My expenses</h1>

            {/* the wide column: the claim form on the left, what waits for you and my claims on the right */}
            <div className="portal-split portal-split-wide">
                {to_decide.length > 0 && (
                    <section className="mt-6">
                        <h2 className="mb-2 text-lg font-bold">
                            Waiting for you
                        </h2>
                        <ul className="space-y-2 text-sm">
                            {to_decide.map((e) => (
                                <li
                                    key={e.id}
                                    className="neo-panel rounded-2xl p-4"
                                >
                                    <strong>{e.employee}</strong>:{' '}
                                    {money(e.amount)} BDT, {e.category} on{' '}
                                    {e.spent_on} — {e.description}
                                    {e.has_receipt && (
                                        <a
                                            href={`/staff/expenses/${e.id}/receipt`}
                                            className={`${QUIET_SMALL} ml-2`}
                                        >
                                            Receipt
                                        </a>
                                    )}
                                    {e.duplicate_warning && (
                                        <p className="text-xs text-amber-500">
                                            {e.duplicate_warning}
                                        </p>
                                    )}
                                    {e.over_budget_warning && (
                                        <p className="text-xs text-red-500">
                                            {e.over_budget_warning}
                                        </p>
                                    )}
                                    {e.over_budget_warning && (
                                        <label className="text-xs">
                                            <input
                                                type="checkbox"
                                                checked={!!above[e.id]}
                                                onChange={(ev) =>
                                                    setAbove({
                                                        ...above,
                                                        [e.id]: ev.target
                                                            .checked,
                                                    })
                                                }
                                            />{' '}
                                            Approve above budget
                                        </label>
                                    )}
                                    <span className="ml-3 inline-flex gap-2">
                                        {[true, false].map((approve) => (
                                            <button
                                                key={String(approve)}
                                                type="button"
                                                className="rounded-lg border border-theme px-3 py-1 text-xs font-bold"
                                                onClick={() =>
                                                    router.post(
                                                        `/staff/expenses/${e.id}/decision`,
                                                        {
                                                            approve,
                                                            above_budget:
                                                                !!above[e.id],
                                                        },
                                                        {
                                                            preserveScroll: true,
                                                        },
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
                        {errors.expense && (
                            <p className="mt-1 text-xs text-red-500">
                                {errors.expense}
                            </p>
                        )}
                    </section>
                )}

                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        form.post('/staff/expenses', {
                            preserveScroll: true,
                            forceFormData: true,
                            onSuccess: () =>
                                form.reset('amount', 'description', 'receipt'),
                        });
                    }}
                    className="portal-lead neo-panel mt-6 space-y-3 rounded-2xl p-6"
                >
                    <h2 className="text-lg font-bold">Claim an expense</h2>
                    <div className="grid gap-3 sm:grid-cols-3">
                        <div>
                            <label
                                htmlFor="cat"
                                className="mb-1 block text-xs font-bold"
                            >
                                What for
                            </label>
                            <GlassSelect
                                id="cat"
                                value={form.data.expense_category_id}
                                onChange={(e) =>
                                    form.setData(
                                        'expense_category_id',
                                        e.target.value,
                                    )
                                }
                                className={INPUT}
                            >
                                {categories.map((c) => (
                                    <option key={c.id} value={c.id}>
                                        {c.name}
                                    </option>
                                ))}
                            </GlassSelect>
                        </div>
                        <div>
                            <label
                                htmlFor="amount"
                                className="mb-1 block text-xs font-bold"
                            >
                                Amount (BDT)
                            </label>
                            <input
                                id="amount"
                                type="number"
                                min={1}
                                value={form.data.amount}
                                onChange={(e) =>
                                    form.setData('amount', e.target.value)
                                }
                                className={INPUT}
                            />
                            {errors.amount && (
                                <p className="mt-1 text-xs text-red-500">
                                    {errors.amount}
                                </p>
                            )}
                        </div>
                        <div>
                            <label
                                htmlFor="spent_on"
                                className="mb-1 block text-xs font-bold"
                            >
                                Day you spent it
                            </label>
                            <GlassDate
                                id="spent_on"
                                type="date"
                                value={form.data.spent_on}
                                onChange={(e) =>
                                    form.setData('spent_on', e.target.value)
                                }
                                className={INPUT}
                            />
                        </div>
                    </div>
                    <div>
                        <label
                            htmlFor="desc"
                            className="mb-1 block text-xs font-bold"
                        >
                            What was it
                        </label>
                        <input
                            id="desc"
                            value={form.data.description}
                            onChange={(e) =>
                                form.setData('description', e.target.value)
                            }
                            className={INPUT}
                        />
                    </div>
                    {projects.length > 0 && (
                        <div>
                            <label
                                htmlFor="project"
                                className="mb-1 block text-xs font-bold"
                            >
                                For a project? (optional)
                            </label>
                            <GlassSelect
                                id="project"
                                value={form.data.project_id}
                                onChange={(e) =>
                                    form.setData('project_id', e.target.value)
                                }
                                className={INPUT}
                            >
                                <option value="">No</option>
                                {projects.map((p) => (
                                    <option key={p.id} value={p.id}>
                                        {p.name}
                                    </option>
                                ))}
                            </GlassSelect>
                        </div>
                    )}
                    <div>
                        <label
                            htmlFor="receipt"
                            className="mb-1 block text-xs font-bold"
                        >
                            Receipt (photo or PDF; needed above {receipt_over}{' '}
                            BDT)
                        </label>
                        <input
                            id="receipt"
                            type="file"
                            accept=".jpg,.jpeg,.png,.pdf"
                            onChange={(e) =>
                                form.setData(
                                    'receipt',
                                    e.target.files?.[0] ?? null,
                                )
                            }
                            className="text-sm"
                        />
                        {errors.receipt && (
                            <p className="mt-1 text-xs text-red-500">
                                {errors.receipt}
                            </p>
                        )}
                    </div>
                    <button
                        type="submit"
                        disabled={
                            form.processing ||
                            !form.data.amount ||
                            !form.data.spent_on ||
                            !form.data.description
                        }
                        className="rounded-xl bg-foreground px-5 py-2 text-xs font-black tracking-widest text-background uppercase disabled:opacity-50"
                    >
                        Send claim
                    </button>
                </form>

                <section className="neo-panel mt-6 rounded-2xl p-6">
                    <h2 className="mb-2 text-lg font-bold">My claims</h2>
                    <ul className="space-y-1 text-sm">
                        {mine.map((e) => (
                            <li key={e.id}>
                                {e.reference}: {money(e.amount)} BDT,{' '}
                                {e.category}, {e.spent_on} —{' '}
                                <StatusChip status={e.status} />
                            </li>
                        ))}
                    </ul>
                </section>
            </div>
        </>
    );
}

StaffExpenses.layout = (page: ReactNode) => <StaffLayout>{page}</StaffLayout>;
