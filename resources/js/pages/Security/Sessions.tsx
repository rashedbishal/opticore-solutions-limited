import type { PagerInfo } from '@/components/Admin/Pager';
import { Head, Link, router } from '@inertiajs/react';
import { QUIET } from '@/cms-glass/buttons';
import { securityLayout } from '@/cms-glass/securityLayout';
import Pager from '@/components/Admin/Pager';

interface Props {
    sessions: {
        id: number;
        who: string;
        device: string | null;
        ip: string | null;
        last: string;
        current: boolean;
    }[];
    pages: PagerInfo;
}

export default function Sessions({ sessions, pages }: Props) {
    return (
        <div className="mx-auto max-w-3xl px-4 py-16 text-sm text-foreground">
            <Head title="Signed-in devices" />
            <h1 className="text-3xl font-black">Signed-in devices</h1>
            <p className="mt-1 text-theme-muted">
                End any you do not recognise, then change your password.
            </p>
            <ul className="mt-6 space-y-2">
                {sessions.map((s) => (
                    <li
                        key={s.id}
                        className="neo-panel flex flex-wrap items-center gap-3 rounded-2xl p-4"
                    >
                        <span className="min-w-0 flex-1 break-words">
                            <strong>{s.who}</strong> · {s.ip} · {s.last}
                            <span className="block text-xs break-all text-theme-muted">
                                {s.device}
                            </span>
                        </span>
                        {s.current ? (
                            <span className="text-xs text-emerald-500">
                                This device
                            </span>
                        ) : (
                            <button
                                type="button"
                                className="rounded-lg border border-theme px-3 py-1 text-xs font-bold"
                                onClick={() =>
                                    router.delete(`/screen/sessions/${s.id}`, {
                                        preserveScroll: true,
                                    })
                                }
                            >
                                End
                            </button>
                        )}
                    </li>
                ))}
            </ul>
            <Pager pages={pages} url="/screen/sessions" />
            <Link href="/staff" className={`${QUIET} mt-6`}>
                ← Back
            </Link>
        </div>
    );
}

Sessions.layout = securityLayout;
