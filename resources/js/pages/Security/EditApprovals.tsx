import type { PagerInfo } from '@/components/Admin/Pager';
import { Head, router } from '@inertiajs/react';
import { QUIET, QUIET_SMALL } from '@/cms-glass/buttons';
import { securityLayout } from '@/cms-glass/securityLayout';
import Pager from '@/components/Admin/Pager';

interface Item {
    id: number;
    summary: string;
    url: string | null;
    status: string;
    mine: boolean;
    since: string;
}

export default function EditApprovals({
    requests,
    pages,
}: {
    requests: Item[];
    pages: PagerInfo;
}) {
    return (
        <div className="mx-auto max-w-xl px-4 py-16 text-sm text-foreground">
            <Head title="Changes waiting for approval" />
            <h1 className="text-3xl font-black">
                Changes waiting for approval
            </h1>
            <p className="mt-1 text-theme-muted">
                A Super Admin needs approval to change something sensitive that
                another changed last.
            </p>
            {requests.length === 0 && <p className="mt-6">Nothing waiting.</p>}
            <ul className="mt-6 space-y-3">
                {requests.map((r) => (
                    <li key={r.id} className="neo-panel rounded-2xl p-4">
                        <p>{r.summary}</p>
                        <p className="mt-1 text-xs text-theme-muted">
                            {r.since}
                            {r.status === 'approved' &&
                                ' · approved, not yet done'}
                        </p>
                        <div className="mt-2 flex gap-4 font-bold text-cyan-500">
                            {r.url && (
                                <a className={QUIET_SMALL} href={r.url}>
                                    Open
                                </a>
                            )}
                            {!r.mine &&
                                r.status === 'pending' &&
                                [true, false].map((approve) => (
                                    <button
                                        className={QUIET_SMALL}
                                        key={String(approve)}
                                        type="button"
                                        onClick={() =>
                                            router.post(
                                                `/screen/edit-approvals/${r.id}`,
                                                { approve },
                                                { preserveScroll: true },
                                            )
                                        }
                                    >
                                        {approve ? 'Approve' : 'Refuse'}
                                    </button>
                                ))}
                        </div>
                    </li>
                ))}
            </ul>
            <Pager pages={pages} url="/screen/edit-approvals" />
            <a href="/admin" className={`${QUIET} mt-6`}>
                ← Back
            </a>
        </div>
    );
}

EditApprovals.layout = securityLayout;
