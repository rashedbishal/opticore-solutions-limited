import { Head, Link } from '@inertiajs/react';
import { clientLayout } from '@/cms-glass/ClientGlass';
import OrderTabs from '@/components/Orders/OrderTabs';
import { money } from '@/lib/money';
import invoiceRoutes from '@/routes/invoices';

interface Row {
    id: string;
    reference: string;
    label: string;
    order: string;
    currency: string;
    amount: string;
    outstanding: string;
    status: string;
    due_on: string | null;
    overdue: boolean;
}

const STATUS: Record<string, string> = {
    issued: 'To pay',
    partially_paid: 'Part paid',
    paid: 'Paid',
};

export default function InvoicesIndex({ invoices }: { invoices: Row[] }) {
    return (
        <div className="mx-auto max-w-3xl px-4 pt-28 pb-24 md:pt-36">
            <Head title="My invoices" />
            <OrderTabs />
            <h1 className="mb-6 text-3xl font-black text-foreground">
                My invoices
            </h1>
            {invoices.length === 0 ? (
                <p className="text-sm text-theme-muted">
                    No invoices yet. They appear here after you approve a
                    quotation.
                </p>
            ) : (
                <ul className="space-y-3">
                    {invoices.map((invoice) => (
                        <li
                            key={invoice.id}
                            className="neo-panel flex items-center justify-between gap-4 rounded-2xl p-4"
                        >
                            <div>
                                <p className="font-bold text-theme">
                                    {invoice.reference} · {invoice.label}
                                </p>
                                <p
                                    className={`text-xs ${invoice.overdue ? 'text-red-500' : 'text-theme-muted'}`}
                                >
                                    {money(invoice.amount)} {invoice.currency} ·{' '}
                                    {STATUS[invoice.status] ?? invoice.status}
                                    {invoice.status !== 'paid' &&
                                        invoice.due_on &&
                                        ` · due ${invoice.due_on}`}
                                    {invoice.overdue && ' · overdue'}
                                </p>
                            </div>
                            <Link
                                href={invoiceRoutes.show.url(invoice.id)}
                                className="text-sm font-bold text-cyan-500 hover:text-cyan-400"
                            >
                                View
                            </Link>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}

InvoicesIndex.layout = clientLayout;
