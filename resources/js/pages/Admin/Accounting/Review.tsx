import type { ReactNode } from 'react';
import { Link, useForm } from '@inertiajs/react';
import { QUIET } from '@/cms-glass/buttons';
import GlassSelect from '@/cms-glass/GlassSelect';
import AdminLayout from '@/components/Layout/AdminLayout';

interface Item {
    key: string;
    label: string;
    what: string;
    state: 'pending' | 'approved' | 'stale' | 'changes_requested';
    latest: {
        status: string;
        reviewer_name: string;
        reviewer_email: string | null;
        notes: string | null;
        reviewed_on: string;
    } | null;
}

interface HistoryRow {
    id: number;
    item: string;
    status: string;
    reviewer_name: string;
    notes: string | null;
    reviewed_on: string;
}

interface Props {
    items: Item[];
    history: HistoryRow[];
    required: boolean;
    cleared: boolean;
}

const STATE: Record<Item['state'], { text: string; color: string }> = {
    pending: { text: 'Waiting for the accountant', color: 'text-amber-400' },
    approved: { text: 'Signed off', color: 'text-emerald-400' },
    stale: {
        text: 'Signed off, but it has changed since',
        color: 'text-amber-400',
    },
    changes_requested: { text: 'Changes requested', color: 'text-red-400' },
};

const INPUT =
    'block w-full rounded-lg border border-white/8 bg-white/4 px-3 py-2 text-sm text-white outline-none';

function Record({ item }: { item: Item }) {
    const form = useForm({
        item: item.key,
        status: 'approved',
        reviewer_name: item.latest?.reviewer_name ?? '',
        reviewer_email: item.latest?.reviewer_email ?? '',
        notes: '',
    });

    return (
        <form
            onSubmit={(e) => {
                e.preventDefault();
                form.post('/admin/accounting/review', {
                    preserveScroll: true,
                    onSuccess: () => form.setData('notes', ''),
                });
            }}
            className="mt-4 grid gap-3 sm:grid-cols-2"
        >
            <input
                aria-label="Accountant's name"
                placeholder="Accountant's name"
                value={form.data.reviewer_name}
                onChange={(e) => form.setData('reviewer_name', e.target.value)}
                className={INPUT}
            />
            <input
                aria-label="Accountant's email"
                placeholder="Accountant's email (optional)"
                value={form.data.reviewer_email}
                onChange={(e) => form.setData('reviewer_email', e.target.value)}
                className={INPUT}
            />
            <GlassSelect
                aria-label="Decision"
                value={form.data.status}
                onChange={(e) => form.setData('status', e.target.value)}
                className={INPUT}
            >
                <option value="approved">Approved</option>
                <option value="changes_requested">Changes requested</option>
            </GlassSelect>
            <input
                aria-label="Notes"
                placeholder="Notes (needed when changes are requested)"
                value={form.data.notes}
                onChange={(e) => form.setData('notes', e.target.value)}
                className={INPUT}
            />
            {(form.errors.notes || form.errors.reviewer_name) && (
                <p className="text-xs text-red-400 sm:col-span-2">
                    {form.errors.notes ?? form.errors.reviewer_name}
                </p>
            )}
            <button
                type="submit"
                disabled={form.processing || !form.data.reviewer_name}
                className="rounded-xl bg-gradient-to-r from-violet-600 to-cyan-500 px-4 py-2 text-sm font-semibold text-white sm:col-span-2"
            >
                Record the accountant&apos;s decision
            </button>
        </form>
    );
}

export default function Review({ items, history, required, cleared }: Props) {
    return (
        <div className="mx-auto max-w-4xl space-y-6">
            <div>
                <Link href="/admin/accounting" className={QUIET}>
                    ← Accounting
                </Link>
                <h1 className="mt-2 text-2xl font-bold text-white">
                    Accountant review
                </h1>
                <p className="mt-1 text-sm text-zinc-400">
                    The system proposes a standard chart of accounts and the
                    statements. Your accountant reviews them, and the decision
                    is recorded here. Nothing on this screen changes the books.
                </p>
                <p className="mt-2 text-sm text-zinc-300">
                    Closing a year{' '}
                    {required
                        ? cleared
                            ? 'is allowed: the chart of accounts and the statements are signed off.'
                            : 'is blocked until the chart of accounts and the statements are signed off (the mother admin can close it with a reason).'
                        : 'does not wait for the accountant. Switch that on in the agency settings.'}
                </p>
                <a
                    href="/admin/accounting/review/chart"
                    className={`${QUIET} mt-3`}
                >
                    Download the chart of accounts for the accountant (CSV) →
                </a>
            </div>

            {items.map((item) => (
                <div
                    key={item.key}
                    className="rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-6"
                >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 className="text-lg font-semibold text-white">
                            {item.label}
                        </h2>
                        <span
                            className={`text-sm font-semibold ${STATE[item.state].color}`}
                        >
                            {STATE[item.state].text}
                        </span>
                    </div>
                    <p className="mt-1 text-sm text-zinc-400">{item.what}</p>
                    {item.latest && (
                        <p className="mt-2 text-xs text-zinc-500">
                            Last decision:{' '}
                            {item.latest.status.replace('_', ' ')} by{' '}
                            {item.latest.reviewer_name} on{' '}
                            {item.latest.reviewed_on}
                            {item.latest.notes ? ` — ${item.latest.notes}` : ''}
                        </p>
                    )}
                    <Record item={item} />
                </div>
            ))}

            <div className="rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-6">
                <h2 className="mb-3 text-lg font-semibold text-white">
                    History
                </h2>
                {history.length === 0 && (
                    <p className="text-sm text-zinc-500">
                        No decisions recorded yet.
                    </p>
                )}
                <ul className="space-y-2 text-sm text-zinc-300">
                    {history.map((row) => (
                        <li key={row.id}>
                            {row.reviewed_on} · {row.item} ·{' '}
                            {row.status.replace('_', ' ')} · {row.reviewer_name}
                            {row.notes ? ` — ${row.notes}` : ''}
                        </li>
                    ))}
                </ul>
            </div>
        </div>
    );
}

Review.layout = (page: ReactNode) => (
    <AdminLayout title="Accountant review">{page}</AdminLayout>
);
