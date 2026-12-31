import type { ReactNode } from 'react';
import { Link } from '@inertiajs/react';
import { QUIET } from '@/cms-glass/buttons';
import AdminLayout from '@/components/Layout/AdminLayout';
import adminRoutes from '@/routes/admin';

interface Row {
    id: string;
    reference: string | null;
    label: string;
    company: string;
    order: string;
    currency: string;
    amount: string;
    outstanding: string;
    status: string;
    due_on: string | null;
    overdue: boolean;
}

const FILTERS = [
    { value: '', label: 'All' },
    { value: 'draft', label: 'Drafts' },
    { value: 'issued', label: 'Issued' },
    { value: 'partially_paid', label: 'Part paid' },
    { value: 'overdue', label: 'Overdue' },
    { value: 'paid', label: 'Paid' },
    { value: 'void', label: 'Cancelled' },
];

const HEAD =
    'px-6 py-3 text-left font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/60 uppercase';

export default function InvoiceIndex({
    invoices,
    status,
}: {
    invoices: Row[];
    status: string | null;
}) {
    return (
        <div className="space-y-6">
            <h1 className="text-2xl font-bold text-white">Invoices</h1>
            <p className="text-xs text-zinc-500">
                Older website sales are in{' '}
                <Link href="/admin/transactions" className="text-cyan-300">
                    Website payments
                </Link>{' '}
                and{' '}
                <Link href="/admin/orders" className="text-cyan-300">
                    Website orders
                </Link>
                . New website purchases appear here as paid invoices.
            </p>
            <p className="text-sm">
                <Link
                    href={adminRoutes.invoices.orders.index.url()}
                    className={QUIET}
                >
                    Orders: cancel, refund or pause →
                </Link>
            </p>
            <nav aria-label="Filter" className="flex flex-wrap gap-2">
                {FILTERS.map((filter) => (
                    <Link
                        key={filter.value}
                        href={adminRoutes.invoices.index.url(
                            filter.value
                                ? { query: { status: filter.value } }
                                : {},
                        )}
                        aria-current={
                            (status ?? '') === filter.value ? 'true' : undefined
                        }
                        data-chosen={
                            (status ?? '') === filter.value || undefined
                        }
                        className="rounded-full border border-white/10 px-3 py-1 text-xs text-zinc-400 hover:text-white"
                    >
                        {filter.label}
                    </Link>
                ))}
            </nav>
            <div className="overflow-x-auto rounded-xl border border-violet-500/15 bg-[#060c1a]/80">
                <table className="min-w-full">
                    <thead>
                        <tr className="border-b border-violet-500/10 bg-violet-500/5">
                            <th className={HEAD}>Invoice</th>
                            <th className={HEAD}>Client</th>
                            <th className={HEAD}>Order</th>
                            <th className={HEAD}>Amount</th>
                            <th className={HEAD}>Still owed</th>
                            <th className={HEAD}>Status</th>
                            <th className={HEAD}>Due</th>
                        </tr>
                    </thead>
                    <tbody>
                        {invoices.length === 0 && (
                            <tr>
                                <td
                                    colSpan={7}
                                    className="px-6 py-8 text-center text-sm text-zinc-500"
                                >
                                    No invoices here.
                                </td>
                            </tr>
                        )}
                        {invoices.map((invoice) => (
                            <tr
                                key={invoice.id}
                                className="border-b border-white/4 last:border-0 hover:bg-violet-500/5"
                            >
                                <td className="px-6 py-2 text-sm whitespace-nowrap">
                                    <Link
                                        href={adminRoutes.invoices.show.url(
                                            invoice.id,
                                        )}
                                        className="text-cyan-300 hover:text-cyan-200"
                                    >
                                        {invoice.reference ?? 'Draft'}
                                    </Link>
                                    <span className="block text-xs text-zinc-500">
                                        {invoice.label}
                                    </span>
                                </td>
                                <td className="px-6 py-2 text-sm text-zinc-300">
                                    {invoice.company}
                                </td>
                                <td className="px-6 py-2 text-sm whitespace-nowrap text-zinc-400">
                                    {invoice.order}
                                </td>
                                <td className="px-6 py-2 text-sm whitespace-nowrap text-zinc-300">
                                    {invoice.amount} {invoice.currency}
                                </td>
                                <td className="px-6 py-2 text-sm text-zinc-300">
                                    {invoice.outstanding}
                                </td>
                                <td className="px-6 py-2 text-sm text-zinc-400 capitalize">
                                    {invoice.status.replace('_', ' ')}
                                    {invoice.overdue && (
                                        <span className="ml-2 rounded bg-red-500/20 px-1.5 text-xs text-red-300">
                                            overdue
                                        </span>
                                    )}
                                </td>
                                <td className="px-6 py-2 text-sm whitespace-nowrap text-zinc-500">
                                    {invoice.due_on ?? '—'}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}

InvoiceIndex.layout = (page: ReactNode) => (
    <AdminLayout title="Invoices">{page}</AdminLayout>
);
