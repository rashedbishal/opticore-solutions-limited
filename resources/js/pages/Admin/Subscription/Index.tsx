import type { ReactNode } from 'react';
import { Link, useForm } from '@inertiajs/react';
import {
    Mail,
    Send,
    ImageIcon,
    AlignLeft,
    AlertTriangle,
    Loader2,
} from 'lucide-react';
import { useState } from 'react';
import {
    destroy,
    offerEmail,
    customEmail,
} from '@/actions/App/Http/Controllers/Admin/SubscriptionController';
import {
    CmsDialogActions,
    CmsDialogHead,
    DIALOG_DANGER_BUTTON,
} from '@/components/Admin/CmsDialog';
import CmsModal from '@/components/Admin/CmsModal';
import { CancelAction, DeleteAction } from '@/components/Admin/RowActions';
import AdminLayout from '@/components/Layout/AdminLayout';

interface SubscriptionRecord {
    id: number;
    email: string;
    created_at: string;
}

interface PaginationLink {
    url: string | null;
    label: string;
    active: boolean;
}

interface Props {
    subscriptions: {
        data: SubscriptionRecord[];
        links: PaginationLink[];
        total: number;
    };
}

function formatDate(iso: string): string {
    return new Date(iso).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
    });
}

function decodePaginationLabel(label: string): string {
    return label.replace(/&laquo;/g, '«').replace(/&raquo;/g, '»');
}

export default function SubscriptionIndex({ subscriptions }: Props) {
    const [deleteTarget, setDeleteTarget] = useState<SubscriptionRecord | null>(
        null,
    );

    const { delete: destroyForm, processing } = useForm();

    const hasPagination =
        subscriptions.links.filter((l) => l.url !== null).length > 2;

    function submitDelete() {
        if (!deleteTarget) {
            return;
        }

        destroyForm(destroy.url(deleteTarget.id), {
            onSuccess: () => setDeleteTarget(null),
        });
    }

    return (
        <div className="space-y-8">
            <h1 className="text-2xl font-bold text-white">Subscriptions</h1>

            {/* Action cards */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Link
                    href={offerEmail.url()}
                    className="group relative overflow-hidden rounded-2xl border border-violet-500/20 bg-[#060c1a]/80 p-6 backdrop-blur-sm transition-all duration-300 hover:border-violet-400/40 hover:shadow-[0_0_30px_rgba(124,58,237,0.15)]"
                >
                    <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-violet-500/50 to-transparent" />
                    <div className="flex items-start gap-4">
                        <div
                            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl"
                            style={{
                                background: 'rgba(124,58,237,0.12)',
                                border: '1px solid rgba(124,58,237,0.3)',
                                boxShadow: '0 0 24px rgba(124,58,237,0.15)',
                            }}
                        >
                            <ImageIcon className="h-5 w-5 text-violet-400" />
                        </div>
                        <div className="flex-1">
                            <p className="mb-1 font-mono text-[9px] tracking-[0.22em] text-violet-400/60 uppercase">
                                ◈ Broadcast
                            </p>
                            <h3 className="text-sm font-semibold text-white">
                                Prepare Broadcast Email
                            </h3>
                            <p className="mt-1 text-xs leading-relaxed text-zinc-500">
                                Send a promotional image to all subscribers via
                                BCC.
                            </p>
                        </div>
                    </div>
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-violet-500/20 to-transparent" />
                </Link>

                <Link
                    href={customEmail.url()}
                    className="group relative overflow-hidden rounded-2xl border border-cyan-500/20 bg-[#060c1a]/80 p-6 backdrop-blur-sm transition-all duration-300 hover:border-cyan-400/40 hover:shadow-[0_0_30px_rgba(6,182,212,0.12)]"
                >
                    <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-500/50 to-transparent" />
                    <div className="flex items-start gap-4">
                        <div
                            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl"
                            style={{
                                background: 'rgba(6,182,212,0.1)',
                                border: '1px solid rgba(6,182,212,0.28)',
                                boxShadow: '0 0 24px rgba(6,182,212,0.12)',
                            }}
                        >
                            <AlignLeft className="h-5 w-5 text-cyan-400" />
                        </div>
                        <div className="flex-1">
                            <p className="mb-1 font-mono text-[9px] tracking-[0.22em] text-cyan-400/60 uppercase">
                                ◈ Compose
                            </p>
                            <h3 className="text-sm font-semibold text-white">
                                Prepare Custom Email
                            </h3>
                            <p className="mt-1 text-xs leading-relaxed text-zinc-500">
                                Full email composer with To, CC, BCC, body, and
                                attachments.
                            </p>
                        </div>
                    </div>
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-cyan-500/20 to-transparent" />
                </Link>
            </div>

            {/* Header */}
            <div className="flex items-center justify-between">
                <p className="text-sm text-zinc-500">
                    {subscriptions.total}{' '}
                    {subscriptions.total === 1 ? 'subscriber' : 'subscribers'}
                </p>
            </div>

            {/* Table */}
            <div className="relative overflow-x-auto rounded-xl border border-violet-500/15 bg-[#060c1a]/80 backdrop-blur-sm">
                <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-violet-500/40 to-transparent" />
                <table className="w-full">
                    <thead>
                        <tr className="border-b border-violet-500/10 bg-violet-500/5">
                            <th className="px-6 py-3 text-left font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/60 uppercase">
                                Email
                            </th>
                            <th className="hidden px-6 py-3 text-left font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/60 uppercase sm:table-cell">
                                Subscribed
                            </th>
                            <th className="px-6 py-3 text-right font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/60 uppercase">
                                Actions
                            </th>
                        </tr>
                    </thead>
                    <tbody>
                        {subscriptions.data.length === 0 ? (
                            <tr>
                                <td
                                    colSpan={3}
                                    className="px-6 py-16 text-center"
                                >
                                    <div className="flex flex-col items-center gap-3">
                                        <Send className="h-8 w-8 text-violet-400/20" />
                                        <p className="text-sm text-zinc-500">
                                            No subscribers yet
                                        </p>
                                    </div>
                                </td>
                            </tr>
                        ) : (
                            subscriptions.data.map((sub) => (
                                <tr
                                    key={sub.id}
                                    className="border-b border-white/4 transition-colors last:border-0 hover:bg-violet-500/5"
                                >
                                    <td className="px-6 py-4">
                                        <div className="flex items-center gap-3">
                                            <div
                                                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
                                                style={{
                                                    background:
                                                        'rgba(124,58,237,0.1)',
                                                    border: '1px solid rgba(124,58,237,0.25)',
                                                }}
                                            >
                                                <Mail className="h-3.5 w-3.5 text-violet-400" />
                                            </div>
                                            <span className="text-sm text-white">
                                                {sub.email}
                                            </span>
                                        </div>
                                    </td>
                                    <td className="hidden px-6 py-4 text-sm whitespace-nowrap text-zinc-500 sm:table-cell">
                                        {formatDate(sub.created_at)}
                                    </td>
                                    <td className="px-6 py-4 text-right whitespace-nowrap">
                                        <DeleteAction
                                            label="Remove"
                                            onClick={() => setDeleteTarget(sub)}
                                        />
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>

            {/* Pagination */}
            {hasPagination && (
                <div className="flex flex-wrap items-center justify-center gap-1 pt-2">
                    {subscriptions.links.map((link, i) => {
                        const label = decodePaginationLabel(link.label);

                        if (!link.url) {
                            return (
                                <span
                                    key={i}
                                    className="flex h-9 min-w-9 items-center justify-center rounded-lg px-3 text-sm text-zinc-600"
                                >
                                    {label}
                                </span>
                            );
                        }

                        return (
                            <a
                                key={i}
                                href={link.url}
                                className={`flex h-9 min-w-9 items-center justify-center rounded-lg px-3 text-sm font-medium transition-colors ${
                                    link.active
                                        ? 'border border-violet-500/30 bg-violet-500/10 text-violet-300'
                                        : 'border border-white/8 bg-white/4 text-zinc-400 hover:bg-white/8'
                                }`}
                            >
                                {label}
                            </a>
                        );
                    })}
                </div>
            )}

            {/* Delete Modal */}
            <CmsModal
                open={!!deleteTarget}
                onClose={() => setDeleteTarget(null)}
                label="Remove subscriber"
                className="max-w-md"
                z="z-50"
            >
                {deleteTarget && (
                    <>
                        <CmsDialogHead
                            tone="danger"
                            icon={AlertTriangle}
                            title="Remove Subscriber"
                        >
                            Remove{' '}
                            <span className="font-semibold text-white">
                                {deleteTarget.email}
                            </span>{' '}
                            from the subscription list?
                        </CmsDialogHead>

                        <CmsDialogActions>
                            <CancelAction
                                label="Cancel"
                                onClick={() => setDeleteTarget(null)}
                            />
                            <button
                                type="button"
                                onClick={submitDelete}
                                disabled={processing}
                                className={DIALOG_DANGER_BUTTON}
                            >
                                {processing ? (
                                    <>
                                        <Loader2 className="h-4 w-4 animate-spin" />
                                        Removing...
                                    </>
                                ) : (
                                    'Remove'
                                )}
                            </button>
                        </CmsDialogActions>
                    </>
                )}
            </CmsModal>
        </div>
    );
}

SubscriptionIndex.layout = (page: ReactNode) => (
    <AdminLayout title="Subscriptions">{page}</AdminLayout>
);
