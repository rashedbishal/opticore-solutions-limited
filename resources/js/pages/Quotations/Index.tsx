import { Head, Link } from '@inertiajs/react';
import { QUIET_SMALL } from '@/cms-glass/buttons';
import { clientLayout } from '@/cms-glass/ClientGlass';
import OrderTabs from '@/components/Orders/OrderTabs';
import { money } from '@/lib/money';
import quotationRoutes from '@/routes/quotations';

interface Row {
    id: string;
    reference: string;
    service: string | null;
    status: string;
    total: string;
    currency: string;
    valid_until: string | null;
}

const STATUS: Record<string, string> = {
    sent: 'Waiting for your decision',
    approved: 'Approved',
    rejected: 'Declined',
    expired: 'Expired',
};

export default function QuotationsIndex({ quotations }: { quotations: Row[] }) {
    return (
        <div className="mx-auto max-w-3xl px-4 pt-28 pb-24 md:pt-36">
            <Head title="My quotations" />
            <OrderTabs />
            <h1 className="mb-6 text-3xl font-black text-foreground">
                My quotations
            </h1>
            {quotations.length === 0 ? (
                <p className="text-sm text-theme-muted">
                    No quotations yet. Your counselor will send one after you
                    send a request.
                </p>
            ) : (
                <ul className="space-y-3">
                    {quotations.map((quotation) => (
                        <li
                            key={quotation.id}
                            className="neo-panel flex items-center justify-between gap-4 rounded-2xl p-4"
                        >
                            <div>
                                <p className="font-bold text-theme">
                                    {quotation.reference}
                                    {quotation.service &&
                                        ` · ${quotation.service}`}
                                </p>
                                <p className="text-xs text-theme-muted">
                                    {money(quotation.total)}{' '}
                                    {quotation.currency} ·{' '}
                                    {STATUS[quotation.status] ??
                                        quotation.status}
                                    {quotation.status === 'sent' &&
                                        quotation.valid_until &&
                                        ` · valid until ${quotation.valid_until}`}
                                </p>
                            </div>
                            <Link
                                href={quotationRoutes.show.url(quotation.id)}
                                className={QUIET_SMALL}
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

QuotationsIndex.layout = clientLayout;
