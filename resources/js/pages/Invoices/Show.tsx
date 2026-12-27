import { Head, Link, useForm } from '@inertiajs/react';
import { clientLayout } from '@/cms-glass/ClientGlass';
import OrderTabs from '@/components/Orders/OrderTabs';
import { money } from '@/lib/money';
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
        credited_amount?: string | null;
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
    const pay = useForm({ amount: invoice.outstanding });
    const payError = (pay.errors as Record<string, string | undefined>).amount;
    const canPayOnline = !paid && invoice.currency === 'BDT';

    return (
        <div className="mx-auto max-w-2xl px-4 pt-28 pb-24 md:pt-36">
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
                        {money(invoice.outstanding)} {invoice.currency}
                    </strong>
                    {invoice.due_on && ` by ${invoice.due_on}`}. You can pay
                    online below, or by bank transfer or cash (tell your
                    counselor and we record it and send you a receipt).
                </p>
            )}

            {canPayOnline && (
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        pay.post(invoiceRoutes.pay.url(invoice.id));
                    }}
                    className="neo-panel mb-6 space-y-3 rounded-2xl p-6"
                >
                    <label
                        htmlFor="pay_amount"
                        className="block text-sm font-bold text-foreground"
                    >
                        Amount to pay now ({invoice.currency})
                    </label>
                    <input
                        id="pay_amount"
                        type="number"
                        min="1"
                        step="0.01"
                        max={invoice.outstanding}
                        value={pay.data.amount}
                        onChange={(e) => pay.setData('amount', e.target.value)}
                        className="w-full rounded-xl border border-theme bg-theme-surface px-4 py-3 text-sm"
                    />
                    {payError && (
                        <p className="text-xs text-red-500">{payError}</p>
                    )}
                    <button
                        type="submit"
                        disabled={pay.processing}
                        className="rounded-xl bg-foreground px-6 py-3 text-xs font-black tracking-widest text-background uppercase disabled:opacity-50"
                    >
                        Pay online
                    </button>
                </form>
            )}

            <dl className="neo-panel space-y-2 rounded-2xl p-6 text-sm text-theme">
                <div className="flex justify-between">
                    <dt>Invoice amount</dt>
                    <dd>
                        {money(invoice.amount)} {invoice.currency}
                    </dd>
                </div>
                <div className="flex justify-between">
                    <dt>VAT included</dt>
                    <dd>{money(invoice.vat_amount)}</dd>
                </div>
                <div className="flex justify-between">
                    <dt>Received</dt>
                    <dd>{money(invoice.paid_amount)}</dd>
                </div>
                {Number(invoice.tax_withheld_amount) > 0 && (
                    <div className="flex justify-between">
                        <dt>Tax you withheld</dt>
                        <dd>{money(invoice.tax_withheld_amount)}</dd>
                    </div>
                )}
                {Number(invoice.credited_amount ?? 0) > 0 && (
                    <div className="flex justify-between">
                        <dt>Credit given</dt>
                        <dd>{money(invoice.credited_amount ?? 0)}</dd>
                    </div>
                )}
                <div className="flex justify-between border-t border-theme pt-2 font-bold">
                    <dt>Balance</dt>
                    <dd>{money(invoice.outstanding)}</dd>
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
                                {payment.received_on} · {money(payment.amount)}{' '}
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

            <div className="mt-8 flex flex-wrap gap-6 text-sm font-bold">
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

InvoiceShow.layout = clientLayout;
