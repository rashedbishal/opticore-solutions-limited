import type { ReactNode } from 'react';
import { Link, router } from '@inertiajs/react';
import { useState } from 'react';
import { QUIET } from '@/cms-glass/buttons';
import GlassDate from '@/cms-glass/GlassDate';
import GlassSelect from '@/cms-glass/GlassSelect';
import AdminLayout from '@/components/Layout/AdminLayout';
import { Fold } from '@/components/UI/Fold';
import adminRoutes from '@/routes/admin';

const INPUT =
    'rounded-lg border border-white/8 bg-white/4 px-3 py-1.5 text-sm text-white outline-none focus:border-violet-500/50';

interface Props {
    filters: { area: string; who: string; what: string; on: string };
    entries: {
        id: string;
        at: string;
        who: string;
        action: string;
        reason: string | null;
        record: string;
        changes: { field: string; from: string; to: string }[];
    }[];
    previous: string | null;
    next: string | null;
}

export default function AuditLogIndex({
    filters,
    entries,
    previous,
    next,
}: Props) {
    const [form, setForm] = useState(filters);
    const apply = (data: Props['filters']) =>
        router.get(adminRoutes.auditLog.index.url(), data, {
            preserveState: true,
        });

    return (
        <div className="mx-auto max-w-5xl space-y-4 text-sm text-zinc-300">
            <h1 className="text-2xl font-bold text-white">Change history</h1>
            <form
                onSubmit={(e) => {
                    e.preventDefault();
                    apply(form);
                }}
                className="flex flex-wrap gap-2"
            >
                <GlassSelect
                    aria-label="Area"
                    value={form.area}
                    onChange={(e) => {
                        const data = { ...form, area: e.target.value };
                        setForm(data);
                        apply(data);
                    }}
                    className={INPUT}
                >
                    <option value="business">Clients, orders and money</option>
                    <option value="staff">Staff records</option>
                </GlassSelect>
                {(
                    [
                        ['who', 'text', 'Who'],
                        ['what', 'text', 'Kind of record'],
                        ['on', 'date', 'Day'],
                    ] as const
                ).map(([field, type, label]) => (
                    <GlassDate
                        key={field}
                        aria-label={label}
                        placeholder={label}
                        type={type}
                        value={form[field]}
                        onChange={(e) =>
                            setForm({ ...form, [field]: e.target.value })
                        }
                        className={INPUT}
                    />
                ))}
                <button type="submit" className={INPUT}>
                    Search
                </button>
            </form>

            <ul className="divide-y divide-white/5 rounded-xl border border-violet-500/15 bg-[#060c1a]/80 px-4">
                {entries.length === 0 && (
                    <li className="py-3">Nothing found.</li>
                )}
                {entries.map((e) => (
                    <li key={e.id} className="py-2">
                        <Fold
                            summary={
                                <>
                                    <span className="text-zinc-500">
                                        {e.at}
                                    </span>{' '}
                                    <strong className="text-white">
                                        {e.who}
                                    </strong>{' '}
                                    {e.action} {e.record}
                                </>
                            }
                            summaryClassName="cursor-pointer"
                        >
                            <ul className="mt-1 pl-4 text-xs text-zinc-400">
                                {e.reason && (
                                    <li className="break-words">
                                        Reason: {e.reason}
                                    </li>
                                )}
                                {e.changes.map((c) => (
                                    <li key={c.field} className="break-all">
                                        {c.field}: {c.from} → {c.to}
                                    </li>
                                ))}
                            </ul>
                        </Fold>
                    </li>
                ))}
            </ul>

            <div className="flex justify-between text-cyan-300">
                {previous ? (
                    <Link className={QUIET} href={previous}>
                        ← Newer
                    </Link>
                ) : (
                    <span />
                )}
                {next && (
                    <Link className={QUIET} href={next}>
                        Older →
                    </Link>
                )}
            </div>
        </div>
    );
}

AuditLogIndex.layout = (page: ReactNode) => (
    <AdminLayout title="Change history">{page}</AdminLayout>
);
