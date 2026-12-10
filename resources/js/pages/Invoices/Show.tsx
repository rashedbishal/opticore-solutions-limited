import { Head, Link } from '@inertiajs/react';
import OrderTabs from '@/components/Orders/OrderTabs';
import invoiceRoutes from '@/routes/invoices';

interface Props {
    invoice: {
        id: string;
        reference: string;
        label: string;
        status: string;
        currency: string;
        amount: string;
        vat_amount: string;
        paid_amount: string;
        tax_withheld_amount: string;
        outstanding: string;
        due_on: string | null;
        order: string;
    };
    payments: {
        id: string;
        receipt: string;
        method: string;
        amount: string;
        received_on: string;
    }[];
}

export default function InvoiceShow({ invoice, payments }: Props) {
    const paid = invoice.status === 'paid';

    return (
        <div className="mx-auto max-w-2xl px-4 py-24">
            <Head title={`Invoice ${invoice.reference}`} />
            <OrderTabs />
            <p className="text-xs font-bold tracking-widest text-theme-muted uppercase">
                {invoice.reference} · order {invoice.order}
            </p>
            <h1 className="mb-6 text-3xl font-black text-foreground">
                {invoice.label}
            </h1>

            {paid ? (
                <p className="mb-6 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-500">
                    This invoice is paid. Thank you.
                </p>
            ) : (
                <p className="mb-6 rounded-xl border border-theme p-4 text-sm text-theme">
                    Still to pay:{' '}
                    <strong>
                        {invoice.outstanding} {invoice.currency}
                    </strong>
                    {invoice.due_on && ` by ${invoice.due_on}`}. To pay, use
                    bank transfer or cash and tell your counselor; we record it
                    and send you a receipt.
                </p>
            )}

            <dl className="neo-panel space-y-2 rounded-2xl p-6 text-sm text-theme">
                <div className="flex justify-between">
                    <dt>Invoice amount</dt>
                    <dd>
                        {invoice.amount} {invoice.currency}
                    </dd>
                </div>
                <div className="flex justify-between">
                    <dt>VAT included</dt>
                    <dd>{invoice.vat_amount}</dd>
                </div>
                <div className="flex justify-between">
                    <dt>Received</dt>
                    <dd>{invoice.paid_amount}</dd>
                </div>
                {Number(invoice.tax_withheld_amount) > 0 && (
                    <div className="flex justify-between">
                        <dt>Tax you withheld</dt>
                        <dd>{invoice.tax_withheld_amount}</dd>
                    </div>
                )}
                <div className="flex justify-between border-t border-theme pt-2 font-bold">
                    <dt>Balance</dt>
                    <dd>{invoice.outstanding}</dd>
                </div>
            </dl>

            {payments.length > 0 && (
                <>
                    <h2 className="mt-8 mb-2 text-lg font-bold text-foreground">
                        Payments received
                    </h2>
                    <ul className="space-y-1 text-sm text-theme">
                        {payments.map((payment) => (
                            <li key={payment.id}>
                                {payment.received_on} · {payment.amount}{' '}
                                {invoice.currency} ·{' '}
                                {payment.method.replace('_', ' ')} ·{' '}
                                <a
                                    className="font-bold text-cyan-500"
                                    href={invoiceRoutes.receipt.url({
                                        invoice: invoice.id,
                                        payment: payment.id,
                                    })}
                                >
                                    Receipt {payment.receipt}
                                </a>
                            </li>
                        ))}
                    </ul>
                </>
            )}

            <div className="mt-8 flex gap-6 text-sm font-bold">
                <a
                    href={invoiceRoutes.pdf.url(invoice.id)}
                    className="text-cyan-500 hover:text-cyan-400"
                >
                    Download invoice PDF
                </a>
                <Link
                    href={invoiceRoutes.index.url()}
                    className="text-cyan-500 hover:text-cyan-400"
                >
                    ← All invoices
                </Link>
            </div>
        </div>
    );
}
