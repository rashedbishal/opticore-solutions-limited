import type { ReactNode } from 'react';
import { Link, router, useForm } from '@inertiajs/react';
import { useState } from 'react';
import { QUIET, QUIET_DANGER, QUIET_SMALL } from '@/cms-glass/buttons';
import GlassDate from '@/cms-glass/GlassDate';
import AdminLayout from '@/components/Layout/AdminLayout';
import { askDelete } from '@/lib/ask';
import adminRoutes from '@/routes/admin';

const INPUT =
    'rounded-lg border border-white/8 bg-white/4 px-3 py-2 text-sm text-white outline-none focus:border-violet-500/50';
const CARD = 'rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-6';
const BUTTON =
    'rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-sm text-zinc-200 disabled:opacity-50';

interface Props {
    year: number;
    holidays: {
        id: number;
        date: string;
        name: string;
        is_optional: boolean;
    }[];
}

function HolidayRow({ h }: { h: Props['holidays'][number] }) {
    const routes = adminRoutes.attendance.holidays;
    const [editing, setEditing] = useState(false);
    const form = useForm({
        holiday_on: h.date,
        name: h.name,
        is_optional: h.is_optional,
    });
    const errors = form.errors as Record<string, string | undefined>;

    if (editing) {
        return (
            <li>
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        form.put(routes.update.url(h.id), {
                            preserveScroll: true,
                            onSuccess: () => setEditing(false),
                        });
                    }}
                    className="flex flex-wrap items-center gap-2"
                >
                    <GlassDate
                        type="date"
                        aria-label="Date"
                        value={form.data.holiday_on}
                        onChange={(e) =>
                            form.setData('holiday_on', e.target.value)
                        }
                        className={INPUT}
                    />
                    <input
                        aria-label="Name"
                        value={form.data.name}
                        onChange={(e) => form.setData('name', e.target.value)}
                        className={INPUT}
                    />
                    <label className="flex items-center gap-1 text-xs text-zinc-300">
                        <input
                            type="checkbox"
                            checked={form.data.is_optional}
                            onChange={(e) =>
                                form.setData('is_optional', e.target.checked)
                            }
                        />
                        Optional
                    </label>
                    <button
                        type="submit"
                        className={BUTTON}
                        disabled={form.processing || !form.data.name}
                    >
                        Save
                    </button>
                    <button
                        type="button"
                        className={QUIET_SMALL}
                        onClick={() => {
                            form.reset();
                            form.clearErrors();
                            setEditing(false);
                        }}
                    >
                        Cancel
                    </button>
                    {errors.holiday_on && (
                        <span className="w-full text-xs text-red-400">
                            {errors.holiday_on}
                        </span>
                    )}
                </form>
            </li>
        );
    }

    return (
        <li className="flex items-center gap-3">
            <span className="w-28 font-mono">{h.date}</span>
            <span className="flex-1">
                {h.name}
                {h.is_optional && (
                    <span className="ml-2 text-xs text-zinc-500">optional</span>
                )}
            </span>
            <button
                type="button"
                className={QUIET_SMALL}
                onClick={() => setEditing(true)}
            >
                Edit
            </button>
            <button
                type="button"
                className={QUIET_DANGER}
                onClick={async () =>
                    (await askDelete(h.name, 'Remove')) &&
                    router.delete(routes.destroy.url(h.id), {
                        preserveScroll: true,
                    })
                }
            >
                Remove
            </button>
        </li>
    );
}

export default function Holidays({ year, holidays }: Props) {
    const form = useForm({ holiday_on: '', name: '', is_optional: false });
    const errors = form.errors as Record<string, string | undefined>;
    const routes = adminRoutes.attendance.holidays;

    return (
        <div className="mx-auto max-w-3xl space-y-6">
            <div className="flex items-end justify-between">
                <h1 className="text-2xl font-bold text-white">
                    Holidays {year}
                </h1>
                <span className="flex gap-3 text-sm text-cyan-300">
                    <Link
                        className={QUIET}
                        href={routes.index.url({ query: { year: year - 1 } })}
                    >
                        ← {year - 1}
                    </Link>
                    <Link
                        className={QUIET}
                        href={routes.index.url({ query: { year: year + 1 } })}
                    >
                        {year + 1} →
                    </Link>
                </span>
            </div>
            <p className="text-sm text-zinc-400">
                Company holidays close the office and lunch selection. Optional
                holidays are listed but nobody is forced to take them.
            </p>

            <div className={CARD}>
                {holidays.length === 0 ? (
                    <p className="text-sm text-zinc-400">No holidays yet.</p>
                ) : (
                    <ul className="space-y-2 text-sm text-zinc-300">
                        {holidays.map((h) => (
                            <HolidayRow
                                key={`${h.id}-${h.date}-${h.name}-${h.is_optional}`}
                                h={h}
                            />
                        ))}
                    </ul>
                )}
            </div>

            <form
                onSubmit={(e) => {
                    e.preventDefault();
                    form.post(routes.store.url(), {
                        preserveScroll: true,
                        onSuccess: () => form.reset(),
                    });
                }}
                className={`${CARD} flex flex-wrap items-end gap-3`}
            >
                <label className="text-sm text-zinc-300">
                    Date
                    <GlassDate
                        type="date"
                        value={form.data.holiday_on}
                        onChange={(e) =>
                            form.setData('holiday_on', e.target.value)
                        }
                        className={`${INPUT} mt-1 block`}
                    />
                    {errors.holiday_on && (
                        <span className="text-xs text-red-400">
                            {errors.holiday_on}
                        </span>
                    )}
                </label>
                <label className="text-sm text-zinc-300">
                    Name
                    <input
                        value={form.data.name}
                        onChange={(e) => form.setData('name', e.target.value)}
                        className={`${INPUT} mt-1 block`}
                    />
                </label>
                <label className="flex items-center gap-2 text-sm text-zinc-300">
                    <input
                        type="checkbox"
                        checked={form.data.is_optional}
                        onChange={(e) =>
                            form.setData('is_optional', e.target.checked)
                        }
                    />
                    Optional
                </label>
                <button
                    type="submit"
                    className={BUTTON}
                    disabled={
                        form.processing ||
                        !form.data.holiday_on ||
                        !form.data.name
                    }
                >
                    Add holiday
                </button>
            </form>

            <Link href={adminRoutes.attendance.index.url()} className={QUIET}>
                ← Attendance
            </Link>
        </div>
    );
}

Holidays.layout = (page: ReactNode) => (
    <AdminLayout title="Holidays">{page}</AdminLayout>
);
