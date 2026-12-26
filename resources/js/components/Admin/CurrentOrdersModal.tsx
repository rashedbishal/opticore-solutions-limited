import {
    Briefcase,
    ExternalLink,
    Hash,
    Loader2,
    ShoppingBag,
    X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { CmsModalFrame } from '@/components/Admin/CmsModal';
import { api } from '@/lib/apiFetch';

interface CurrentOrder {
    id: number;
    task_name: string;
    order_number: string | null;
    state: 'pending' | 'in progress';
    date: string | null;
}

interface CurrentOrdersModalProps {
    conversationId: number;
    userName: string;
    onClose: () => void;
}

const STATE_STYLES = {
    pending: 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20',
    'in progress': 'bg-blue-500/10 text-blue-400 border-blue-500/20',
} as const;

export default function CurrentOrdersModal({
    conversationId,
    userName,
    onClose,
}: CurrentOrdersModalProps) {
    const [orders, setOrders] = useState<CurrentOrder[] | null>(null);
    const [loadError, setLoadError] = useState<string | null>(null);

    useEffect(() => {
        let active = true;

        api.get<CurrentOrder[]>(
            `/admin/api/customer-conversations/${conversationId}/current-orders`,
        )
            .then((res) => {
                if (active) {
                    setOrders(res.data);
                }
            })
            .catch(() => {
                if (active) {
                    setLoadError('Failed to load current orders.');
                }
            });

        return () => {
            active = false;
        };
    }, [conversationId]);

    return (
        <CmsModalFrame
            onClose={onClose}
            label="Current orders"
            className="flex max-h-[85vh] max-w-lg flex-col"
        >
            <div className="mb-5 flex shrink-0 items-center justify-between gap-3">
                <h2 className="truncate text-xl font-bold text-white">
                    Current Orders — {userName}
                </h2>
                <button
                    type="button"
                    data-icon
                    aria-label="Close"
                    title="Close"
                    onClick={onClose}
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center text-zinc-400"
                >
                    <X className="h-4 w-4" />
                </button>
            </div>

            <div className="-mx-1 flex-1 overflow-y-auto px-1">
                {orders === null && !loadError && (
                    <div className="flex items-center justify-center gap-2 py-10 text-sm text-zinc-500">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Loading…
                    </div>
                )}

                {loadError && (
                    <p className="py-10 text-center text-sm text-red-400">
                        {loadError}
                    </p>
                )}

                {orders?.length === 0 && (
                    <div className="flex flex-col items-center gap-2 py-10 text-center">
                        <ShoppingBag className="h-8 w-8 text-zinc-500" />
                        <p className="text-sm text-zinc-500">
                            No active orders for {userName}.
                        </p>
                    </div>
                )}

                <div className="space-y-2">
                    {orders?.map((order) => (
                        // (even padding, not px/py: a rounded link with px- and py- is drawn as a glass capsule)
                        <a
                            key={order.id}
                            href={`/admin/tasks/${order.id}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="group flex items-center gap-3 rounded-xl border border-violet-500/15 p-2.5 transition-colors hover:border-[#007aff]/40"
                        >
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#007aff]/12 text-[#007aff]">
                                <Briefcase className="h-4 w-4" />
                            </div>

                            <div className="min-w-0 flex-1">
                                <p className="truncate text-sm font-semibold text-white">
                                    {order.task_name}
                                </p>
                                <div className="mt-0.5 flex items-center gap-2.5 text-xs text-zinc-500">
                                    {order.order_number ? (
                                        <span className="flex items-center gap-1 font-mono">
                                            <Hash className="h-3 w-3" />
                                            {order.order_number}
                                        </span>
                                    ) : (
                                        <span className="italic">
                                            Manual task
                                        </span>
                                    )}
                                    {order.date && <span>{order.date}</span>}
                                </div>
                            </div>

                            <div className="flex shrink-0 items-center gap-2">
                                <span
                                    className={`rounded-full border px-2 py-0.5 text-[11px] font-medium capitalize ${STATE_STYLES[order.state]}`}
                                >
                                    {order.state}
                                </span>
                                <ExternalLink className="h-3.5 w-3.5 text-zinc-500 transition-colors group-hover:text-[#007aff]" />
                            </div>
                        </a>
                    ))}
                </div>
            </div>
        </CmsModalFrame>
    );
}
