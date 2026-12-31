import type { ReactNode } from 'react';
import { Link, router } from '@inertiajs/react';
import { QUIET_SMALL } from '@/cms-glass/buttons';
import AdminLayout from '@/components/Layout/AdminLayout';
import { Fold } from '@/components/UI/Fold';
import adminRoutes from '@/routes/admin';

interface Props {
    figures: { label: string; value: string; url: string }[];
    hidden?: string[];
    waiting: {
        id: string;
        kind: string;
        url: string;
        reason: string | null;
        by: string | null;
        since: string;
        mine: boolean;
    }[];
}

const CARD = 'rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-4';

export default function Overview({ figures, waiting, hidden = [] }: Props) {
    return (
        <div className="mx-auto max-w-5xl space-y-6 text-sm text-zinc-300">
            <h1 className="text-2xl font-bold text-white">Agency overview</h1>

            <ul data-tiles className="grid gap-3 sm:grid-cols-3">
                {figures
                    .filter((f) => !hidden.includes(f.label))
                    .map((f) => (
                        <li key={f.label}>
                            <Link href={f.url} className={`${CARD} block`}>
                                <span className="block text-xs text-zinc-500">
                                    {f.label}
                                </span>
                                <span className="text-2xl font-bold text-white">
                                    {f.value}
                                </span>
                            </Link>
                        </li>
                    ))}
            </ul>

            <Fold
                className="text-xs"
                summary="Choose what to show"
                summaryClassName="cursor-pointer text-zinc-500"
            >
                <div className="mt-2 flex flex-wrap gap-3">
                    {figures.map((f) => (
                        <label
                            key={f.label}
                            className="flex items-center gap-1"
                        >
                            <input
                                type="checkbox"
                                checked={!hidden.includes(f.label)}
                                onChange={(e) =>
                                    router.put(
                                        adminRoutes.agencyOverview.hide.url(),
                                        {
                                            hidden: e.target.checked
                                                ? hidden.filter(
                                                      (h) => h !== f.label,
                                                  )
                                                : [...hidden, f.label],
                                        },
                                        { preserveScroll: true },
                                    )
                                }
                            />
                            {f.label}
                        </label>
                    ))}
                </div>
            </Fold>

            <div className={CARD}>
                <h2 className="mb-2 text-lg font-bold text-white">
                    Waiting for a decision ({waiting.length})
                </h2>
                {waiting.length === 0 && <p>Nothing is waiting.</p>}
                <ul className="divide-y divide-white/5">
                    {waiting.map((w) => (
                        <li key={w.id} className="flex flex-wrap gap-3 py-2">
                            <span className="w-full font-bold text-white sm:w-40">
                                {w.kind}
                            </span>
                            <span className="flex-1">
                                {w.reason}
                                <span className="block text-xs text-zinc-500">
                                    {w.by} · since {w.since}
                                </span>
                            </span>
                            {w.mine && (
                                <span className="text-xs text-amber-300">
                                    yours to decide
                                </span>
                            )}
                            <Link href={w.url} className={QUIET_SMALL}>
                                Open
                            </Link>
                        </li>
                    ))}
                </ul>
            </div>
        </div>
    );
}

Overview.layout = (page: ReactNode) => (
    <AdminLayout title="Agency overview">{page}</AdminLayout>
);
