import type { ReactNode } from 'react';
import { router, useForm } from '@inertiajs/react';
import { QUIET_DANGER } from '@/cms-glass/buttons';
import GlassSelect from '@/cms-glass/GlassSelect';
import AdminLayout from '@/components/Layout/AdminLayout';
import StatusChip from '@/components/UI/StatusChip';
import { askDelete } from '@/lib/ask';
import adminRoutes from '@/routes/admin';

const INPUT =
    'rounded-lg border border-white/8 bg-white/4 px-3 py-1.5 text-sm text-white outline-none focus:border-violet-500/50';
const CARD = 'rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-4';
const BUTTON =
    'rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-sm text-zinc-200 disabled:opacity-50';

interface Props {
    rules: {
        id: number;
        name: string;
        trigger: string;
        threshold: number;
        notify: string;
        status: string;
    }[];
    triggers: { key: string; label: string; unit: string }[];
    targets: { key: string; label: string }[];
    stopped: boolean;
    is_super: boolean;
    log: { id: number; name: string; summary: string; ran_at: string }[];
}

const routes = adminRoutes.automation;

export default function Automation({
    rules,
    triggers,
    targets,
    stopped,
    is_super,
    log,
}: Props) {
    const form = useForm({
        name: '',
        trigger: triggers[0]?.key ?? '',
        threshold: '1',
        notify: 'super_admins',
    });
    const unit = triggers.find((t) => t.key === form.data.trigger)?.unit;
    const post = (url: string, data: Record<string, string | boolean>) =>
        router.post(url, data, { preserveScroll: true });

    return (
        <div className="mx-auto max-w-4xl space-y-4 text-sm text-zinc-300">
            <h1 className="text-2xl font-bold text-white">Automation rules</h1>

            <div className={`${CARD} flex items-center gap-3`}>
                <span className="flex-1">
                    {stopped ? (
                        <strong className="text-red-400">
                            All rules are stopped.
                        </strong>
                    ) : (
                        'Rules that are on run every hour. They only send alerts.'
                    )}
                </span>
                {(!stopped || is_super) && (
                    <button
                        type="button"
                        className={BUTTON}
                        onClick={() =>
                            post(routes.stop.url(), { stopped: !stopped })
                        }
                    >
                        {stopped ? 'Start again' : 'Stop everything'}
                    </button>
                )}
            </div>

            <ul className="space-y-2">
                {rules.map((r) => (
                    <li
                        key={r.id}
                        className={`${CARD} flex flex-wrap items-center gap-3`}
                    >
                        <span className="flex-1">
                            <strong className="text-white">{r.name}</strong>
                            <span className="block text-xs text-zinc-500">
                                {
                                    triggers.find((t) => t.key === r.trigger)
                                        ?.label
                                }{' '}
                                · {r.threshold}{' '}
                                {
                                    triggers.find((t) => t.key === r.trigger)
                                        ?.unit
                                }{' '}
                                · tell{' '}
                                {targets.find((t) => t.key === r.notify)
                                    ?.label ?? r.notify}{' '}
                                · <StatusChip status={r.status} />
                            </span>
                        </span>
                        {r.status === 'active' ? (
                            <button
                                type="button"
                                className={BUTTON}
                                onClick={() =>
                                    post(routes.status.url(r.id), {
                                        status: 'paused',
                                    })
                                }
                            >
                                Pause
                            </button>
                        ) : (
                            is_super && (
                                <button
                                    type="button"
                                    className={BUTTON}
                                    onClick={() =>
                                        post(routes.status.url(r.id), {
                                            status: 'active',
                                        })
                                    }
                                >
                                    Switch on
                                </button>
                            )
                        )}
                        <button
                            type="button"
                            className={QUIET_DANGER}
                            onClick={async () =>
                                (await askDelete(r.name)) &&
                                router.delete(routes.destroy.url(r.id), {
                                    preserveScroll: true,
                                })
                            }
                        >
                            Delete
                        </button>
                    </li>
                ))}
            </ul>

            <form
                onSubmit={(e) => {
                    e.preventDefault();
                    form.post(routes.store.url(), {
                        preserveScroll: true,
                        onSuccess: () => form.reset('name'),
                    });
                }}
                className={`${CARD} flex flex-wrap items-center gap-2`}
            >
                <input
                    aria-label="Rule name"
                    placeholder="Rule name"
                    value={form.data.name}
                    onChange={(e) => form.setData('name', e.target.value)}
                    className={INPUT}
                />
                <GlassSelect
                    aria-label="When"
                    value={form.data.trigger}
                    onChange={(e) => form.setData('trigger', e.target.value)}
                    className={INPUT}
                >
                    {triggers.map((t) => (
                        <option key={t.key} value={t.key}>
                            {t.label}
                        </option>
                    ))}
                </GlassSelect>
                <label className="flex items-center gap-3 whitespace-nowrap">
                    <input
                        type="number"
                        min={0}
                        value={form.data.threshold}
                        onChange={(e) =>
                            form.setData('threshold', e.target.value)
                        }
                        className={`${INPUT} w-24`}
                    />
                    {unit}
                </label>
                <GlassSelect
                    aria-label="Tell"
                    value={form.data.notify}
                    onChange={(e) => form.setData('notify', e.target.value)}
                    className={INPUT}
                >
                    {targets.map((t) => (
                        <option key={t.key} value={t.key}>
                            Tell {t.label}
                        </option>
                    ))}
                </GlassSelect>
                <button
                    type="submit"
                    className={BUTTON}
                    disabled={form.processing || !form.data.name}
                >
                    Add rule
                </button>
            </form>

            <h2 className="text-lg font-bold text-white">What ran</h2>
            <ul className="space-y-1">
                {log.map((l) => (
                    <li key={l.id}>
                        <span className="text-zinc-500">
                            {l.ran_at.slice(0, 16)}
                        </span>{' '}
                        {l.name}: {l.summary}
                    </li>
                ))}
            </ul>
        </div>
    );
}

Automation.layout = (page: ReactNode) => (
    <AdminLayout title="Automation">{page}</AdminLayout>
);
