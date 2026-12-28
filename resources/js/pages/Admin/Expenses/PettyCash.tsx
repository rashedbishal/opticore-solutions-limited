import type { ReactNode } from 'react';
import { Link, useForm } from '@inertiajs/react';
import { QUIET } from '@/cms-glass/buttons';
import GlassDate from '@/cms-glass/GlassDate';
import GlassSelect from '@/cms-glass/GlassSelect';
import AdminLayout from '@/components/Layout/AdminLayout';
import adminRoutes from '@/routes/admin';

const INPUT =
    'rounded-lg border border-white/8 bg-white/4 px-2 py-1.5 text-sm text-white outline-none focus:border-violet-500/50';
const CARD = 'rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-6';

interface Props {
    balance: string;
    entries: {
        id: number;
        kind: string;
        amount: string;
        date: string;
        description: string;
        by: string | null;
    }[];
}

export default function PettyCash({ balance, entries }: Props) {
    const form = useForm({
        kind: 'spend',
        amount: '',
        entry_on: new Date().toISOString().slice(0, 10),
        description: '',
    });
    const errors = form.errors as Record<string, string | undefined>;

    return (
        <div className="mx-auto max-w-3xl space-y-6">
            <h1 className="text-2xl font-bold text-white">
                Petty cash: {balance} BDT in the box
            </h1>

            <form
                onSubmit={(e) => {
                    e.preventDefault();
                    form.post(adminRoutes.expenses.pettyCash.store.url(), {
                        preserveScroll: true,
                        onSuccess: () => form.reset('amount', 'description'),
                    });
                }}
                className={`${CARD} flex flex-wrap items-center gap-2`}
            >
                <GlassSelect
                    aria-label="In or out"
                    value={form.data.kind}
                    onChange={(e) => form.setData('kind', e.target.value)}
                    className={INPUT}
                >
                    <option value="spend">Money spent</option>
                    <option value="topup">Money put in</option>
                </GlassSelect>
                <input
                    aria-label="Amount"
                    type="number"
                    min="0.01"
                    step="0.01"
                    placeholder="Amount"
                    value={form.data.amount}
                    onChange={(e) => form.setData('amount', e.target.value)}
                    className={`${INPUT} w-28`}
                />
                <GlassDate
                    aria-label="Date"
                    type="date"
                    value={form.data.entry_on}
                    onChange={(e) => form.setData('entry_on', e.target.value)}
                    className={INPUT}
                />
                <input
                    aria-label="What for"
                    placeholder="What for"
                    value={form.data.description}
                    onChange={(e) =>
                        form.setData('description', e.target.value)
                    }
                    className={`${INPUT} flex-1`}
                />
                <button
                    type="submit"
                    disabled={
                        form.processing ||
                        !form.data.amount ||
                        !form.data.description
                    }
                    className="rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-sm text-zinc-200 disabled:opacity-50"
                >
                    Record
                </button>
                {(errors.amount || errors.entry_on) && (
                    <p className="w-full text-sm text-red-400">
                        {errors.amount ?? errors.entry_on}
                    </p>
                )}
                <p className="w-full text-xs text-zinc-500">
                    Entries cannot be edited. Fix a mistake with an opposite
                    entry.
                </p>
            </form>

            <div className={CARD}>
                <ul className="space-y-1 text-sm text-zinc-300">
                    {entries.map((e) => (
                        <li key={e.id} className="flex flex-nowrap gap-3">
                            <span className="w-20 font-mono sm:w-24">
                                {e.date}
                            </span>
                            <span className="flex-1">
                                {e.description}
                                <span className="block text-xs text-zinc-500 sm:ml-2 sm:inline">
                                    {e.by}
                                </span>
                            </span>
                            <span
                                className={
                                    e.kind === 'topup'
                                        ? 'text-emerald-400'
                                        : undefined
                                }
                            >
                                {e.kind === 'topup' ? '+' : '−'}
                                {e.amount}
                            </span>
                        </li>
                    ))}
                </ul>
            </div>

            <Link href={adminRoutes.expenses.index.url()} className={QUIET}>
                ← Staff expenses
            </Link>
        </div>
    );
}

PettyCash.layout = (page: ReactNode) => (
    <AdminLayout title="Petty cash">{page}</AdminLayout>
);
