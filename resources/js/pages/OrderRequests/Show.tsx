import { Head, Link } from '@inertiajs/react';
import { clientLayout } from '@/cms-glass/ClientGlass';
import OrderTabs from '@/components/Orders/OrderTabs';
import orderRequests from '@/routes/order-requests';

interface Props {
    request: {
        id: string;
        reference: string;
        service: string;
        status: string;
        is_quick_response: boolean;
        submitted_at: string;
        counselor: string | null;
    };
    summary: { label: string; answer: string; file?: string | null }[];
    extras?: {
        id?: number;
        service: string;
        summary: { label: string; answer: string; file?: string | null }[];
    }[];
}

export default function OrderRequestShow({
    request,
    summary,
    extras = [],
}: Props) {
    return (
        <div className="mx-auto max-w-2xl px-4 pt-28 pb-24 md:pt-36">
            <Head title={`Request ${request.reference}`} />
            <OrderTabs />
            <p className="text-xs font-bold tracking-widest text-theme-muted uppercase">
                {request.reference}
            </p>
            <h1 className="mb-2 text-3xl font-black text-foreground">
                {request.service}
            </h1>
            <p className="mb-8 text-sm text-theme-muted">
                {request.counselor
                    ? `Your counselor is ${request.counselor}.`
                    : 'A counselor will pick this up soon and prepare your quotation.'}
                {request.is_quick_response && ' Marked as a quick response.'}
            </p>

            <dl className="neo-panel space-y-4 rounded-2xl p-6">
                {summary.map((row) => (
                    <div key={row.label}>
                        <dt className="text-xs font-bold text-theme-muted">
                            {row.label}
                        </dt>
                        <dd className="text-sm whitespace-pre-line text-theme">
                            {row.file ? (
                                <a
                                    href={`/order-requests/${request.id}/files/${row.file}`}
                                    className="underline"
                                >
                                    {row.answer}
                                </a>
                            ) : (
                                row.answer
                            )}
                        </dd>
                    </div>
                ))}
            </dl>

            {extras.map((extra) => (
                <div key={extra.service} className="mt-6">
                    <h2 className="mb-2 text-sm font-bold text-theme">
                        Also in this order: {extra.service}
                    </h2>
                    <dl className="neo-panel space-y-4 rounded-2xl p-6">
                        {extra.summary.map((row) => (
                            <div key={row.label}>
                                <dt className="text-xs font-bold text-theme-muted">
                                    {row.label}
                                </dt>
                                <dd className="text-sm whitespace-pre-line text-theme">
                                    {row.file ? (
                                        <a
                                            href={`/order-requests/${request.id}/files/${row.file}?item=${extra.id}`}
                                            className="underline"
                                        >
                                            {row.answer}
                                        </a>
                                    ) : (
                                        row.answer
                                    )}
                                </dd>
                            </div>
                        ))}
                    </dl>
                </div>
            ))}

            <Link
                href={orderRequests.index.url()}
                className="mt-6 inline-block text-sm font-bold text-cyan-500 hover:text-cyan-400"
            >
                ← All my requests
            </Link>
        </div>
    );
}

OrderRequestShow.layout = clientLayout;
