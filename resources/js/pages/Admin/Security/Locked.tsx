import type { ReactNode } from 'react';
import { router } from '@inertiajs/react';
import AdminLayout from '@/components/Layout/AdminLayout';

export default function Locked({
    accounts,
}: {
    accounts: { id: number; name: string; email: string }[];
}) {
    return (
        <div className="mx-auto max-w-2xl space-y-3 text-sm text-zinc-300">
            <h1 className="text-2xl font-bold text-white">Locked accounts</h1>
            {accounts.length === 0 && <p>No account is locked.</p>}
            {accounts.map((a) => (
                <p key={a.id} className="flex items-center gap-3">
                    <span className="min-w-0 flex-1 break-words">
                        {a.name} · {a.email}
                    </span>
                    <button
                        type="button"
                        className="rounded-lg border border-white/10 px-3 py-1.5"
                        onClick={() =>
                            router.post(
                                `/admin/locked-accounts/${a.id}`,
                                {},
                                { preserveScroll: true },
                            )
                        }
                    >
                        Unlock
                    </button>
                </p>
            ))}
        </div>
    );
}

Locked.layout = (page: ReactNode) => (
    <AdminLayout title="Locked accounts">{page}</AdminLayout>
);
