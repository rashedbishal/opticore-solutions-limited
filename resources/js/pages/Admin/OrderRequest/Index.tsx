import type { ReactNode } from 'react';
import { Link } from '@inertiajs/react';
import { Zap } from 'lucide-react';
import AdminLayout from '@/components/Layout/AdminLayout';
import StatusChip from '@/components/UI/StatusChip';
import adminRoutes from '@/routes/admin';

interface Row {
    id: string;
    reference: string;
    company: string;
    service: string;
    status: string;
    is_quick_response: boolean;
    counselor: string | null;
    submitted_at: string;
}

const HEAD =
    'px-6 py-3 text-left font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/60 uppercase';

export default function OrderRequestIndex({ requests }: { requests: Row[] }) {
    return (
        <div className="space-y-6">
            <h1 className="text-2xl font-bold text-white">Order Requests</h1>
            <div className="overflow-x-auto rounded-xl border border-violet-500/15 bg-[#060c1a]/80">
                <table className="min-w-full">
                    <thead>
                        <tr className="border-b border-violet-500/10 bg-violet-500/5">
                            <th className={HEAD}>Reference</th>
                            <th className={HEAD}>Client</th>
                            <th className={HEAD}>Service</th>
                            <th className={HEAD}>Status</th>
                            <th className={HEAD}>Counselor</th>
                            <th className={HEAD}>Sent</th>
                        </tr>
                    </thead>
                    <tbody>
                        {requests.length === 0 && (
                            <tr>
                                <td
                                    colSpan={6}
                                    className="px-6 py-8 text-center text-sm text-zinc-500"
                                >
                                    No requests yet.
                                </td>
                            </tr>
                        )}
                        {requests.map((request) => (
                            <tr
                                key={request.id}
                                className="border-b border-white/4 last:border-0 hover:bg-violet-500/5"
                            >
                                <td className="px-6 py-2 text-sm font-medium whitespace-nowrap text-white">
                                    <Link
                                        href={adminRoutes.orderRequests.show.url(
                                            request.id,
                                        )}
                                        className="text-cyan-300 hover:text-cyan-200"
                                    >
                                        {request.reference}
                                    </Link>
                                    {request.is_quick_response && (
                                        <Zap
                                            aria-label="Quick response"
                                            className="ml-2 inline h-3.5 w-3.5 text-amber-400"
                                        />
                                    )}
                                </td>
                                <td className="px-6 py-2 text-sm text-zinc-300">
                                    {request.company}
                                </td>
                                <td className="px-6 py-2 text-sm text-zinc-400">
                                    {request.service}
                                </td>
                                <td className="px-6 py-2 text-sm">
                                    <StatusChip status={request.status} />
                                </td>
                                <td className="px-6 py-2 text-sm text-zinc-400">
                                    {request.counselor ?? '—'}
                                </td>
                                <td className="px-6 py-2 text-sm text-zinc-500">
                                    {new Date(
                                        request.submitted_at,
                                    ).toLocaleDateString()}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}

OrderRequestIndex.layout = (page: ReactNode) => (
    <AdminLayout title="Order Requests">{page}</AdminLayout>
);
