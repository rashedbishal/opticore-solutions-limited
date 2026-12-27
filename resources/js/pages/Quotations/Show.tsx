import { Head, Link, router, usePage } from '@inertiajs/react';
import { useState } from 'react';
import { clientLayout } from '@/cms-glass/ClientGlass';
import OrderTabs from '@/components/Orders/OrderTabs';
import { money } from '@/lib/money';
import quotationRoutes from '@/routes/quotations';

interface Props {
    quotation: {
        id: string;
        reference: string;
        status: string;
        service: string | null;
        renewal_requested: boolean;
        order_reference: string | null;
    };
    version: {
        version: number;
        currency: string;
        lines: {
            description: string;
            quantity: string;
            unit_price: string;
            amount: string;
        }[];
        subtotal: string;
        discount_percent: string;
        discount_amount: string;
        vat_rate: string;
        vat_amount: string;
        prices_include_vat: boolean;
        total: string;
        payment_terms: { label: string; percent: number; amount: string }[];
        terms: string | null;
        notes: string | null;
        scope?: string | null;
        assumptions?: string | null;
        exclusions?: string | null;
        deliverables_text?: string | null;
        revisions_included?: number | null;
        estimated_delivery_days: number | null;
        valid_until: string | null;
    };
}

export default function QuotationShow({ quotation, version }: Props) {
    const { errors } = usePage().props as { errors: Record<string, string> };
    const [reason, setReason] = useState('');
    const [declining, setDeclining] = useState(false);
    const open = quotation.status === 'sent';

    return (
        <div className="mx-auto max-w-2xl px-4 pt-28 pb-24 md:pt-36">
            <Head title={`Quotation ${quotation.reference}`} />
            <OrderTabs />
            <p className="text-xs font-bold tracking-widest text-theme-muted uppercase">
                {quotation.reference} · version {version.version}
            </p>
            <h1 className="mb-2 text-3xl font-black text-foreground">
                {quotation.service ?? 'Quotation'}
            </h1>
            {open && version.valid_until && (
                <p className="mb-6 text-sm text-theme-muted">
                    Valid until {version.valid_until}.
                </p>
            )}

            {errors.quotation && (
                <p className="mb-4 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-500">
                    {errors.quotation}
                </p>
            )}
            {quotation.status === 'approved' && (
                <p className="mb-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-500">
                    You approved this quotation.
                    {quotation.order_reference &&
                        ` Your order is ${quotation.order_reference}.`}
                </p>
            )}
            {quotation.status === 'rejected' && (
                <p className="mb-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-500">
                    You declined this quotation.
                </p>
            )}
            {quotation.status === 'expired' && (
                <div className="mb-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-500">
                    This quotation has expired.{' '}
                    {quotation.renewal_requested ? (
                        'We asked your counselor to renew it.'
                    ) : (
                        <button
                            type="button"
                            className="font-bold underline"
                            onClick={() =>
                                router.post(
                                    quotationRoutes.renew.url(quotation.id),
                                )
                            }
                        >
                            Ask for a renewal
                        </button>
                    )}
                </div>
            )}

            <div className="neo-panel rounded-2xl p-6">
                <table className="w-full text-sm text-theme">
                    <thead>
                        <tr className="text-left text-xs text-theme-muted">
                            <th className="pb-2">Item</th>
                            <th className="hidden pb-2 pl-4 text-right sm:table-cell">
                                Qty
                            </th>
                            <th className="hidden pb-2 pl-4 text-right sm:table-cell">
                                Price
                            </th>
                            <th className="pb-2 pl-4 text-right">Amount</th>
                        </tr>
                    </thead>
                    <tbody>
                        {version.lines.map((line, i) => (
                            <tr key={i} className="border-t border-theme">
                                <td className="py-2">
                                    {line.description}
                                    <span className="block text-xs text-theme-muted sm:hidden">
                                        {Number(line.quantity)} ×{' '}
                                        {money(line.unit_price)}
                                    </span>
                                </td>
                                <td className="hidden py-2 pl-4 text-right sm:table-cell">
                                    {Number(line.quantity)}
                                </td>
                                <td className="hidden py-2 pl-4 text-right sm:table-cell">
                                    {money(line.unit_price)}
                                </td>
                                <td className="py-2 pl-4 text-right align-top">
                                    {money(line.amount)}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
                <dl className="mt-4 ml-auto max-w-xs space-y-1 text-sm text-theme">
                    <div className="flex justify-between">
                        <dt>Subtotal</dt>
                        <dd>{money(version.subtotal)}</dd>
                    </div>
                    {Number(version.discount_amount) > 0 && (
                        <div className="flex justify-between">
                            <dt>Discount</dt>
                            <dd>−{money(version.discount_amount)}</dd>
                        </div>
                    )}
                    <div className="flex justify-between">
                        <dt>
                            VAT {Number(version.vat_rate)}%
                            {version.prices_include_vat && ' (included)'}
                        </dt>
                        <dd>{money(version.vat_amount)}</dd>
                    </div>
                    <div className="flex justify-between border-t border-theme pt-1 font-bold">
                        <dt>Total ({version.currency})</dt>
                        <dd>{money(version.total)}</dd>
                    </div>
                </dl>
            </div>

            <h2 className="mt-8 mb-2 text-lg font-bold text-foreground">
                How you pay
            </h2>
            <ul className="space-y-1 text-sm text-theme">
                {version.payment_terms.map((term, i) => (
                    <li key={i}>
                        {term.label}: {Number(term.percent)}% (
                        {money(term.amount)} {version.currency})
                    </li>
                ))}
            </ul>

            {version.estimated_delivery_days && (
                <p className="mt-4 text-sm text-theme">
                    Estimated delivery: {version.estimated_delivery_days}{' '}
                    working days after the first payment and all material are
                    received.
                </p>
            )}
            {(
                [
                    ['scope', 'Scope'],
                    ['deliverables_text', 'Deliverables'],
                    ['assumptions', 'Assumptions'],
                    ['exclusions', 'Exclusions'],
                ] as const
            ).map(
                ([field, label]) =>
                    version[field] && (
                        <div key={field} className="mt-4 text-sm text-theme">
                            <p className="font-bold text-foreground">{label}</p>
                            <p className="whitespace-pre-line">
                                {version[field]}
                            </p>
                        </div>
                    ),
            )}
            {version.revisions_included !== null &&
                version.revisions_included !== undefined && (
                    <p className="mt-4 text-sm text-theme">
                        Revisions included: {version.revisions_included}
                    </p>
                )}
            {version.notes && (
                <p className="mt-4 text-sm whitespace-pre-line text-theme">
                    {version.notes}
                </p>
            )}
            {version.terms && (
                <p className="mt-4 text-xs whitespace-pre-line text-theme-muted">
                    {version.terms}
                </p>
            )}

            <div className="mt-8 space-y-4">
                {open && (
                    <div className="flex flex-wrap gap-3">
                        <button
                            type="button"
                            onClick={() =>
                                router.post(
                                    quotationRoutes.approve.url(quotation.id),
                                )
                            }
                            className="rounded-xl bg-foreground px-6 py-3 text-xs font-black tracking-widest text-background uppercase"
                        >
                            Approve quotation
                        </button>
                        <button
                            type="button"
                            onClick={() => setDeclining(true)}
                            className="rounded-xl border border-theme px-6 py-3 text-xs font-bold text-theme"
                        >
                            Decline
                        </button>
                    </div>
                )}
                {open && declining && (
                    <div className="space-y-2">
                        <textarea
                            aria-label="Reason (optional)"
                            value={reason}
                            onChange={(e) => setReason(e.target.value)}
                            placeholder="Tell us why (optional)"
                            rows={3}
                            className="w-full rounded-xl border border-theme bg-theme-surface px-4 py-3 text-sm text-theme"
                        />
                        <button
                            type="button"
                            onClick={() =>
                                router.post(
                                    quotationRoutes.reject.url(quotation.id),
                                    { reason },
                                )
                            }
                            className="rounded-xl bg-red-600 px-5 py-2 text-xs font-bold text-white"
                        >
                            Confirm decline
                        </button>
                    </div>
                )}
                <div className="flex flex-wrap gap-6 text-sm font-bold">
                    <a
                        href={quotationRoutes.pdf.url(quotation.id)}
                        className="text-cyan-500 hover:text-cyan-400"
                    >
                        Download PDF
                    </a>
                    <Link
                        href={quotationRoutes.index.url()}
                        className="text-cyan-500 hover:text-cyan-400"
                    >
                        ← All quotations
                    </Link>
                </div>
            </div>
        </div>
    );
}

QuotationShow.layout = clientLayout;
