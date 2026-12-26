import {
    AlertTriangle,
    Banknote,
    Calendar,
    Loader2,
    Wallet,
    X,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import {
    CmsDialogActions,
    CmsDialogHead,
    CmsPasswordField,
    DIALOG_DANGER_BUTTON,
} from '@/components/Admin/CmsDialog';
import CmsModal, { CmsModalFrame } from '@/components/Admin/CmsModal';
import { CancelAction, DeleteAction } from '@/components/Admin/RowActions';
import useEscapeKey from '@/hooks/useEscapeKey';
import { api } from '@/lib/apiFetch';

interface PendingPayment {
    id: string;
    service: string;
    plan: string;
    amount: string;
    currency: string;
    date: string | null;
    checkout_url: string;
}

interface PendingPaymentsModalProps {
    conversationId: number;
    userName: string;
    onClose: () => void;
}

function DeleteConfirmation({
    payment,
    conversationId,
    onCancel,
    onDeleted,
}: {
    payment: PendingPayment;
    conversationId: number;
    onCancel: () => void;
    onDeleted: (id: string) => void;
}) {
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [processing, setProcessing] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setProcessing(true);
        setError(null);

        try {
            await api.delete(
                `/admin/api/customer-conversations/${conversationId}/pending-payments/${payment.id}`,
                { password },
            );
            onDeleted(payment.id);
        } catch (err: unknown) {
            const message =
                (err as any)?.response?.data?.message ??
                'Failed to delete this pending payment.';
            setError(message);
            setProcessing(false);
        }
    };

    return (
        <>
            <CmsDialogHead
                tone="danger"
                icon={AlertTriangle}
                title="Delete Pending Payment"
            >
                This will permanently delete{' '}
                <span className="font-semibold text-white">
                    {payment.service} ({payment.plan})
                </span>
                . The client will no longer see it as a pending payment. This
                cannot be undone.
            </CmsDialogHead>

            <form onSubmit={handleSubmit} className="mt-5">
                <CmsPasswordField
                    id="pending-payment-delete-password"
                    label="Your admin password"
                    value={password}
                    onChange={setPassword}
                    placeholder="Your admin password"
                    error={error || undefined}
                    shown={showPassword}
                    onToggle={() => setShowPassword((p) => !p)}
                />

                <CmsDialogActions>
                    <CancelAction label="Cancel" onClick={onCancel} />
                    <button
                        type="submit"
                        disabled={processing || !password}
                        className={DIALOG_DANGER_BUTTON}
                    >
                        {processing ? (
                            <>
                                <Loader2 className="h-4 w-4 animate-spin" />
                                Deleting...
                            </>
                        ) : (
                            'Delete Payment'
                        )}
                    </button>
                </CmsDialogActions>
            </form>
        </>
    );
}

export default function PendingPaymentsModal({
    conversationId,
    userName,
    onClose,
}: PendingPaymentsModalProps) {
    useEscapeKey(onClose, true);
    const [payments, setPayments] = useState<PendingPayment[] | null>(null);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<PendingPayment | null>(
        null,
    );

    useEffect(() => {
        let active = true;

        api.get<PendingPayment[]>(
            `/admin/api/customer-conversations/${conversationId}/pending-payments`,
        )
            .then((res) => {
                if (active) {
                    setPayments(res.data);
                }
            })
            .catch(() => {
                if (active) {
                    setLoadError('Failed to load pending payments.');
                }
            });

        return () => {
            active = false;
        };
    }, [conversationId]);

    const handleDeleted = (id: string) => {
        setPayments((prev) => prev?.filter((p) => p.id !== id) ?? prev);
        setDeleteTarget(null);
    };

    return (
        <>
            <CmsModalFrame
                onClose={onClose}
                label="Pending payments"
                className="flex max-h-[85vh] max-w-lg flex-col"
            >
                <div className="mb-5 flex shrink-0 items-center justify-between gap-3">
                    <h2 className="truncate text-xl font-bold text-white">
                        Pending Payments — {userName}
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
                    {payments === null && !loadError && (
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

                    {payments?.length === 0 && (
                        <div className="flex flex-col items-center gap-2 py-10 text-center">
                            <Wallet className="h-8 w-8 text-zinc-500" />
                            <p className="text-sm text-zinc-500">
                                No pending payments for {userName}.
                            </p>
                        </div>
                    )}

                    <div className="space-y-2">
                        {payments?.map((payment) => (
                            <div
                                key={payment.id}
                                className="flex items-center gap-3 rounded-xl border border-violet-500/15 px-3 py-2.5"
                            >
                                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#007aff]/12 text-[#007aff]">
                                    <Banknote className="h-4 w-4" />
                                </div>
                                <div className="min-w-0 flex-1">
                                    <p className="truncate text-sm font-semibold text-white">
                                        {payment.service}
                                        <span className="ml-1.5 font-normal text-zinc-500">
                                            · {payment.plan}
                                        </span>
                                    </p>
                                    <div className="mt-0.5 flex items-center gap-2.5 text-xs text-zinc-500">
                                        <span className="font-mono">
                                            {payment.currency}{' '}
                                            {Number(
                                                payment.amount,
                                            ).toLocaleString()}
                                        </span>
                                        {payment.date && (
                                            <span className="flex items-center gap-1">
                                                <Calendar className="h-3 w-3" />
                                                {payment.date}
                                            </span>
                                        )}
                                    </div>
                                </div>
                                <DeleteAction
                                    onClick={() => setDeleteTarget(payment)}
                                />
                            </div>
                        ))}
                    </div>
                </div>
            </CmsModalFrame>

            <CmsModal
                open={!!deleteTarget}
                onClose={() => setDeleteTarget(null)}
                label="Delete pending payment"
                className="max-w-md"
                z="z-[200]"
            >
                {deleteTarget && (
                    <DeleteConfirmation
                        payment={deleteTarget}
                        conversationId={conversationId}
                        onCancel={() => setDeleteTarget(null)}
                        onDeleted={handleDeleted}
                    />
                )}
            </CmsModal>
        </>
    );
}
