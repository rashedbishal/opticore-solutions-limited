import { Link, router, usePage } from '@inertiajs/react';
import { useState } from 'react';
import { QUIET_SMALL } from '@/cms-glass/buttons';

export interface ClosureInfo {
    closed: string | null;
    checks: { label: string; done: boolean }[];
    items: string[];
    authority: string;
    may_close: boolean;
    super: boolean;
}

export default function ClosureCard({
    projectId,
    closure,
}: {
    projectId: string;
    closure: ClosureInfo;
}) {
    const [ticked, setTicked] = useState<string[]>([]);
    const [reason, setReason] = useState('');
    const errors = usePage().props.errors as Record<string, string | undefined>;
    const send = (action: string, data: Record<string, string | string[]>) =>
        router.post(`/admin/projects/${projectId}/${action}`, data, {
            preserveScroll: true,
        });
    const ready = closure.checks.every((c) => c.done);

    return (
        <div className="space-y-2 rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-5 text-sm text-zinc-300">
            <h2 className="text-lg font-bold text-white">Financial closure</h2>
            {(errors.closure ?? errors.project) && (
                <p className="text-red-400">
                    {errors.closure ?? errors.project}
                </p>
            )}
            {closure.closed ? (
                <>
                    <p>
                        Closed {closure.closed}. Nothing new can be added to it.
                    </p>
                    {closure.super && (
                        <div className="flex flex-wrap gap-2">
                            <input
                                aria-label="Why it is being reopened"
                                placeholder="Why reopen it?"
                                value={reason}
                                onChange={(e) => setReason(e.target.value)}
                                className="rounded-lg border border-white/8 bg-white/4 px-3 py-1.5 text-white"
                            />
                            <button
                                type="button"
                                disabled={!reason}
                                onClick={() => send('reopen', { reason })}
                                className="rounded-lg border border-white/10 px-3 disabled:opacity-40"
                            >
                                Reopen
                            </button>
                        </div>
                    )}
                </>
            ) : (
                <>
                    {closure.checks.map((check) => (
                        <p
                            key={check.label}
                            className={
                                check.done
                                    ? 'text-emerald-400'
                                    : 'text-amber-300'
                            }
                        >
                            {check.done ? '✓' : '○'} {check.label}
                        </p>
                    ))}
                    {closure.items.map((item) => (
                        <label key={item} className="flex items-center gap-2">
                            <input
                                type="checkbox"
                                disabled={!closure.may_close}
                                checked={ticked.includes(item)}
                                onChange={(e) =>
                                    setTicked(
                                        e.target.checked
                                            ? [...ticked, item]
                                            : ticked.filter((t) => t !== item),
                                    )
                                }
                            />
                            {item}
                        </label>
                    ))}
                    <button
                        type="button"
                        disabled={
                            !closure.may_close ||
                            !ready ||
                            ticked.length < closure.items.length
                        }
                        onClick={() => send('close', { ticked })}
                        className="rounded-lg border border-white/10 px-3 py-1.5 disabled:opacity-40"
                    >
                        Close the project
                    </button>
                    {!closure.may_close && (
                        <p className="text-xs text-zinc-500">
                            Closing is for: {closure.authority}.
                        </p>
                    )}
                </>
            )}
            {closure.super && (
                <Link
                    href="/admin/projects/closure-rules"
                    className={QUIET_SMALL}
                >
                    Edit the checklists →
                </Link>
            )}
        </div>
    );
}

export function ClientWaitCard({
    projectId,
    wait,
}: {
    projectId: string;
    wait: { since: string | null; for: string | null; total_days: number };
}) {
    const [what, setWhat] = useState('');
    const base = `/admin/projects/${projectId}/client-wait`;

    return (
        <div className="space-y-2 rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-5 text-sm text-zinc-300">
            <h2 className="text-lg font-bold text-white">
                Waiting for the client
            </h2>
            {wait.since ? (
                <>
                    <p>
                        Waiting since {wait.since}: {wait.for}. The client is
                        reminded; deadlines move later by the days waited.
                    </p>
                    <button
                        type="button"
                        className="rounded-lg border border-white/10 px-3 py-1.5"
                        onClick={() =>
                            router.delete(base, { preserveScroll: true })
                        }
                    >
                        The client answered
                    </button>
                </>
            ) : (
                <div className="flex flex-wrap gap-2">
                    <input
                        aria-label="What we are waiting for"
                        placeholder="What do we need from them?"
                        value={what}
                        onChange={(e) => setWhat(e.target.value)}
                        className="min-w-60 flex-1 rounded-lg border border-white/8 bg-white/4 px-3 py-1.5 text-white"
                    />
                    <button
                        type="button"
                        disabled={!what}
                        onClick={() =>
                            router.post(
                                base,
                                { what },
                                { preserveScroll: true },
                            )
                        }
                        className="rounded-lg border border-white/10 px-3 disabled:opacity-40"
                    >
                        Mark as waiting
                    </button>
                </div>
            )}
            {wait.total_days > 0 && (
                <p className="text-xs text-zinc-500">
                    {wait.total_days} day(s) waited so far, left out of the
                    deadlines.
                </p>
            )}
        </div>
    );
}
