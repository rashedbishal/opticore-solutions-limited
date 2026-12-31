import type { ReactNode } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import { useState } from 'react';
import { QUIET, QUIET_SMALL } from '@/cms-glass/buttons';
import GlassSelect from '@/cms-glass/GlassSelect';
import AdminLayout from '@/components/Layout/AdminLayout';
import { Fold } from '@/components/UI/Fold';
import { ask } from '@/lib/ask';
import adminRoutes from '@/routes/admin';

const INPUT =
    'rounded-lg border border-white/8 bg-white/4 px-2 py-1.5 text-sm text-white outline-none focus:border-violet-500/50';
const CARD = 'rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-4';
const BUTTON =
    'rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-sm text-zinc-200 disabled:opacity-50';

interface Order {
    id: string;
    reference: string;
    company: string;
    total: string;
    cancelled: string | null;
    overdue: boolean;
    refundable: string;
    refunds: { id: number; text: string }[];
    project: string | null;
    change_of?: string | null;
    change_url?: string | null;
}

const routes = adminRoutes.invoices.orders;

function OrderCard({ order }: { order: Order }) {
    const [reason, setReason] = useState('');
    const [amount, setAmount] = useState('');
    const [method, setMethod] = useState('bank_transfer');
    const post = (url: string, data: Record<string, string> = {}) =>
        router.post(url, data, { preserveScroll: true });

    return (
        <li className={`${CARD} space-y-2`}>
            <p>
                <strong className="text-white">{order.reference}</strong> ·{' '}
                {order.company} · {order.total}
                {order.project && ` · ${order.project}`}
                {order.change_of && (
                    <span className="ml-2 text-violet-300">
                        change to {order.change_of}
                    </span>
                )}
                {order.overdue && (
                    <span className="ml-2 text-red-400">payment overdue</span>
                )}
            </p>
            {order.cancelled && (
                <p className="text-amber-300">Cancelled {order.cancelled}</p>
            )}
            {order.change_url && (
                <a href={order.change_url} className={QUIET_SMALL}>
                    Change the scope: write another quotation →
                </a>
            )}
            {order.refunds.map((r) => (
                <p key={r.id} className="text-xs text-zinc-500">
                    Refund {r.text}
                </p>
            ))}
            <Fold
                summary="Cancel, refund or pause"
                summaryClassName="cursor-pointer text-cyan-300"
            >
                <div className="mt-2 space-y-2">
                    <input
                        aria-label="Reason"
                        placeholder="Reason"
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        className={`${INPUT} w-full`}
                    />
                    <div className="flex flex-wrap gap-2">
                        {!order.cancelled && (
                            <button
                                type="button"
                                className={BUTTON}
                                disabled={!reason}
                                onClick={async () =>
                                    (await ask(`Cancel ${order.reference}?`, {
                                        yes: 'Cancel order',
                                        no: 'Keep it',
                                        danger: true,
                                    })) &&
                                    post(routes.cancel.url(order.id), {
                                        reason,
                                    })
                                }
                            >
                                Cancel order
                            </button>
                        )}
                        {Number(order.refundable) > 0 && (
                            <>
                                <input
                                    aria-label="Refund amount"
                                    placeholder={`Up to ${order.refundable}`}
                                    type="number"
                                    min="0.01"
                                    step="0.01"
                                    value={amount}
                                    onChange={(e) => setAmount(e.target.value)}
                                    className={`${INPUT} w-36`}
                                />
                                <GlassSelect
                                    aria-label="Refunded by"
                                    value={method}
                                    onChange={(e) => setMethod(e.target.value)}
                                    className={INPUT}
                                >
                                    <option value="bank_transfer">Bank</option>
                                    <option value="cash">Cash</option>
                                    <option value="online">Online</option>
                                </GlassSelect>
                                <button
                                    type="button"
                                    className={BUTTON}
                                    disabled={!amount || !reason}
                                    onClick={() =>
                                        post(routes.refund.url(order.id), {
                                            amount,
                                            method,
                                            reason,
                                            refunded_on: new Date()
                                                .toISOString()
                                                .slice(0, 10),
                                        })
                                    }
                                >
                                    Record refund
                                </button>
                            </>
                        )}
                        {order.overdue && order.project && (
                            <button
                                type="button"
                                className={BUTTON}
                                onClick={() =>
                                    post(routes.suspend.url(order.id))
                                }
                            >
                                Pause project until paid
                            </button>
                        )}
                    </div>
                </div>
            </Fold>
        </li>
    );
}

export default function Orders({ orders }: { orders: Order[] }) {
    const errors = usePage().props.errors as Record<string, string | undefined>;
    const message = errors.reason ?? errors.amount ?? errors.hold;

    return (
        <div className="mx-auto max-w-4xl space-y-4 text-sm text-zinc-300">
            <h1 className="text-2xl font-bold text-white">Confirmed orders</h1>
            <Link href="/admin/retainers" className={QUIET}>
                Monthly retainers →
            </Link>
            {message && <p className="text-red-400">{message}</p>}
            <ul className="space-y-2">
                {orders.map((o) => (
                    <OrderCard key={`${o.id}-${o.refundable}`} order={o} />
                ))}
            </ul>
        </div>
    );
}

Orders.layout = (page: ReactNode) => (
    <AdminLayout title="Orders">{page}</AdminLayout>
);
