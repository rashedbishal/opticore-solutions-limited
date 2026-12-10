import type { ReactNode } from 'react';
import { Link, useForm } from '@inertiajs/react';
import AdminLayout from '@/components/Layout/AdminLayout';
import adminRoutes from '@/routes/admin';

const CARD = 'rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-6';

interface Field {
    key: string;
    label: string;
    min: number;
    max: number;
    group: string;
    value: number;
}

interface Change {
    key: string;
    label: string;
    old: string | null;
    new: string;
    by: string | null;
    at: string;
}

export default function Agency({
    fields,
    changes = [],
}: {
    fields: Field[];
    changes?: Change[];
}) {
    const form = useForm({
        values: Object.fromEntries(
            fields.map((f) => [f.key.replaceAll('.', '_'), String(f.value)]),
        ) as Record<string, string>,
    });
    const errors = form.errors as Record<string, string | undefined>;
    const groups = [...new Set(fields.map((f) => f.group))];

    return (
        <>
            <form
                onSubmit={(e) => {
                    e.preventDefault();
                    form.put(adminRoutes.configuration.agency.update.url(), {
                        preserveScroll: true,
                    });
                }}
                className="mx-auto max-w-2xl space-y-6"
            >
                <h1 className="text-2xl font-bold text-white">
                    Agency settings
                </h1>
                <p className="text-sm text-zinc-400">
                    Timings and limits for the work side. They take effect at
                    once.
                </p>
                {groups.map((group) => (
                    <div key={group} className={`${CARD} space-y-4`}>
                        <h2 className="text-lg font-bold text-white">
                            {group}
                        </h2>
                        {fields
                            .filter((f) => f.group === group)
                            .map((f) => {
                                const id = f.key.replaceAll('.', '_');

                                return (
                                    <div key={f.key}>
                                        <label
                                            htmlFor={id}
                                            className="mb-1 block text-sm text-zinc-300"
                                        >
                                            {f.label}
                                        </label>
                                        <input
                                            id={id}
                                            type="number"
                                            min={f.min}
                                            max={f.max}
                                            value={form.data.values[id]}
                                            onChange={(e) =>
                                                form.setData('values', {
                                                    ...form.data.values,
                                                    [id]: e.target.value,
                                                })
                                            }
                                            className="w-28 rounded-lg border border-white/8 bg-white/4 px-3 py-2 text-sm text-white"
                                        />
                                        {errors[`values.${id}`] && (
                                            <p className="mt-1 text-xs text-red-400">
                                                {errors[`values.${id}`]}
                                            </p>
                                        )}
                                    </div>
                                );
                            })}
                    </div>
                ))}
                <div className="flex items-center gap-4">
                    <button
                        type="submit"
                        disabled={form.processing}
                        className="rounded-lg border border-violet-400/30 bg-violet-600 px-5 py-2 text-sm font-semibold text-white disabled:opacity-50"
                    >
                        Save
                    </button>
                    <Link
                        href={adminRoutes.configuration.index.url()}
                        className="text-sm text-cyan-300"
                    >
                        ← Configuration
                    </Link>
                </div>
            </form>
            {changes.length > 0 && (
                <details className="mx-auto mt-6 max-w-4xl text-sm text-zinc-400">
                    <summary className="cursor-pointer font-bold text-white">
                        Recent changes
                    </summary>
                    <ul className="mt-2 space-y-1">
                        {changes.map((c, i) => (
                            <li key={`${c.key}-${c.at}-${i}`}>
                                {c.at} · {c.by}: {c.label} {c.old ?? 'not set'}{' '}
                                → {c.new}
                            </li>
                        ))}
                    </ul>
                </details>
            )}
        </>
    );
}

Agency.layout = (page: ReactNode) => (
    <AdminLayout title="Agency settings">{page}</AdminLayout>
);
