import { Head, Link } from '@inertiajs/react';
import { QUIET } from '@/cms-glass/buttons';
import { clientLayout } from '@/cms-glass/ClientGlass';
import { shortDate } from '@/lib/money';
import orderRequests from '@/routes/order-requests';

interface Row {
    id: string;
    reference: string;
    service: string;
    status: string;
    submitted_at: string;
}

const STATUS: Record<string, string> = {
    new: 'Waiting for a counselor',
    assigned: 'With your counselor',
    closed: 'Closed',
};

export default function OrderRequestsIndex({ requests }: { requests: Row[] }) {
    return (
        <div className="px-4 py-6 sm:px-6 md:py-8 lg:px-8">
            <Head title="My requests" />
            <h1 className="mb-6 text-3xl font-black text-foreground">
                My requests
            </h1>
            {requests.length === 0 ? (
                <p className="text-sm text-theme-muted">
                    You have not sent any requests yet.
                </p>
            ) : (
                <ul className="portal-cols-2 space-y-3">
                    {requests.map((request) => (
                        <li
                            key={request.id}
                            className="neo-panel flex items-center justify-between gap-4 rounded-2xl p-4"
                        >
                            <div>
                                <p className="font-bold text-theme">
                                    {request.reference} · {request.service}
                                </p>
                                <p className="text-xs text-theme-muted">
                                    {shortDate(request.submitted_at)} ·{' '}
                                    {STATUS[request.status] ?? request.status}
                                </p>
                            </div>
                            <Link
                                href={orderRequests.show.url(request.id)}
                                className={QUIET}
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

OrderRequestsIndex.layout = clientLayout;
