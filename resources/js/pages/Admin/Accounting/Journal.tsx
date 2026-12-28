import type { ReactNode } from 'react';
import { Link, router, useForm } from '@inertiajs/react';
import { useState } from 'react';
import { QUIET, QUIET_DANGER } from '@/cms-glass/buttons';
import GlassDate from '@/cms-glass/GlassDate';
import GlassSelect from '@/cms-glass/GlassSelect';
import AdminLayout from '@/components/Layout/AdminLayout';
import { ask } from '@/lib/ask';
import adminRoutes from '@/routes/admin';

const INPUT =
    'rounded-lg border border-white/8 bg-white/4 px-2 py-1.5 text-sm text-white outline-none focus:border-violet-500/50';
const CARD = 'rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-6';
const BUTTON =
    'rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-sm text-zinc-200 disabled:opacity-50';

interface Props {
    accounts: {
        id: number;
        code: string;
        name: string;
        type: string;
        is_active: boolean;
    }[];
    types: string[];
    entries: {
        id: number;
        reference: string;
        date: string;
        description: string;
        can_reverse: boolean;
        lines: {
            id: number;
            account: string;
            memo: string | null;
            debit: string;
            credit: string;
        }[];
    }[];
}

const routes = adminRoutes.accounting;
const blank = { account: '', debit: '', credit: '' };

export default function Journal({ accounts, types, entries }: Props) {
    const form = useForm({
        entry_on: new Date().toISOString().slice(0, 10),
        description: '',
        lines: [{ ...blank }, { ...blank }],
    });
    const [account, setAccount] = useState({
        code: '',
        name: '',
        type: 'expense',
    });
    const errors = form.errors as Record<string, string | undefined>;
    const total = (side: 'debit' | 'credit') =>
        form.data.lines.reduce(
            (sum, l) => sum + Math.round(Number(l[side] || 0) * 100),
            0,
        ) / 100;
    const setLine = (index: number, change: Partial<typeof blank>) =>
        form.setData(
            'lines',
            form.data.lines.map((l, i) =>
                i === index ? { ...l, ...change } : l,
            ),
        );

    return (
        <div className="mx-auto max-w-5xl space-y-6 text-sm text-zinc-300">
            <div className="flex items-center justify-between">
                <h1 className="text-2xl font-bold text-white">Journal</h1>
                <Link href={routes.index.url()} className={QUIET}>
                    ← Reports
                </Link>
            </div>

            <form
                onSubmit={(e) => {
                    e.preventDefault();
                    form.post(routes.journal.store.url(), {
                        preserveScroll: true,
                        onSuccess: () => form.reset(),
                    });
                }}
                className={`${CARD} space-y-2`}
            >
                <h2 className="text-lg font-bold text-white">Enter by hand</h2>
                <div className="flex flex-wrap gap-2">
                    <GlassDate
                        aria-label="Date"
                        type="date"
                        value={form.data.entry_on}
                        onChange={(e) =>
                            form.setData('entry_on', e.target.value)
                        }
                        className={INPUT}
                    />
                    <input
                        aria-label="Description"
                        placeholder="What happened"
                        value={form.data.description}
                        onChange={(e) =>
                            form.setData('description', e.target.value)
                        }
                        className={`${INPUT} flex-1`}
                    />
                </div>
                {form.data.lines.map((line, index) => (
                    <div
                        key={index}
                        className="flex flex-wrap gap-2 sm:flex-nowrap"
                    >
                        <GlassSelect
                            aria-label={`Account ${index + 1}`}
                            value={line.account}
                            onChange={(e) =>
                                setLine(index, { account: e.target.value })
                            }
                            className={`${INPUT} w-full sm:w-auto sm:flex-1`}
                        >
                            <option value="">Account…</option>
                            {accounts
                                .filter((a) => a.is_active)
                                .map((a) => (
                                    <option key={a.id} value={a.id}>
                                        {a.code} {a.name}
                                    </option>
                                ))}
                        </GlassSelect>
                        {(['debit', 'credit'] as const).map((side) => (
                            <input
                                key={side}
                                aria-label={`${side} ${index + 1}`}
                                placeholder={side}
                                type="number"
                                min="0"
                                step="0.01"
                                value={line[side]}
                                onChange={(e) =>
                                    setLine(index, { [side]: e.target.value })
                                }
                                className={`${INPUT} min-w-0 flex-1 sm:w-32 sm:flex-none`}
                            />
                        ))}
                    </div>
                ))}
                <div className="flex items-center gap-4">
                    <button
                        type="button"
                        className={BUTTON}
                        onClick={() =>
                            form.setData('lines', [
                                ...form.data.lines,
                                { ...blank },
                            ])
                        }
                    >
                        Add line
                    </button>
                    <span>
                        Debit {total('debit')} · Credit {total('credit')}
                    </span>
                    <button
                        type="submit"
                        className={BUTTON}
                        disabled={
                            form.processing ||
                            !form.data.description ||
                            total('debit') === 0 ||
                            total('debit') !== total('credit')
                        }
                    >
                        Post entry
                    </button>
                </div>
                {errors.lines && <p className="text-red-400">{errors.lines}</p>}
            </form>

            <div className={CARD}>
                {entries.map((e) => (
                    <div
                        key={e.id}
                        className="border-b border-white/5 py-2 last:border-0"
                    >
                        <p className="flex flex-wrap gap-x-3">
                            <strong>{e.reference}</strong>
                            <span>{e.date}</span>
                            <span className="w-full sm:w-auto sm:flex-1">
                                {e.description}
                            </span>
                            {e.can_reverse && (
                                <button
                                    type="button"
                                    className={QUIET_DANGER}
                                    onClick={async () =>
                                        (await ask(`Reverse ${e.reference}?`, {
                                            yes: 'Reverse',
                                            danger: true,
                                        })) &&
                                        router.post(
                                            routes.journal.reverse.url(e.id),
                                            {},
                                            { preserveScroll: true },
                                        )
                                    }
                                >
                                    Reverse
                                </button>
                            )}
                        </p>
                        {e.lines.map((l) => (
                            <p
                                key={l.id}
                                className="flex flex-nowrap gap-3 text-xs text-zinc-500 sm:pl-6"
                            >
                                <span className="min-w-0 flex-1">
                                    {l.account}
                                    {l.memo && ` · ${l.memo}`}
                                </span>
                                <span className="w-20 text-right sm:w-24">
                                    {Number(l.debit) ? l.debit : ''}
                                </span>
                                <span className="w-20 text-right sm:w-24">
                                    {Number(l.credit) ? l.credit : ''}
                                </span>
                            </p>
                        ))}
                    </div>
                ))}
            </div>

            <div className={`${CARD} flex flex-wrap items-center gap-2`}>
                <h2 className="w-full text-lg font-bold text-white">
                    New account
                </h2>
                <input
                    aria-label="Account code"
                    placeholder="Code"
                    value={account.code}
                    onChange={(e) =>
                        setAccount({ ...account, code: e.target.value })
                    }
                    className={`${INPUT} w-24`}
                />
                <input
                    aria-label="Account name"
                    placeholder="Name"
                    value={account.name}
                    onChange={(e) =>
                        setAccount({ ...account, name: e.target.value })
                    }
                    className={INPUT}
                />
                <GlassSelect
                    aria-label="Account type"
                    value={account.type}
                    onChange={(e) =>
                        setAccount({ ...account, type: e.target.value })
                    }
                    className={INPUT}
                >
                    {types.map((t) => (
                        <option key={t} value={t}>
                            {t}
                        </option>
                    ))}
                </GlassSelect>
                <button
                    type="button"
                    className={BUTTON}
                    disabled={!account.code || !account.name}
                    onClick={() =>
                        router.post(routes.accounts.store.url(), account, {
                            preserveScroll: true,
                            onSuccess: () =>
                                setAccount({
                                    code: '',
                                    name: '',
                                    type: 'expense',
                                }),
                        })
                    }
                >
                    Add account
                </button>
            </div>
        </div>
    );
}

Journal.layout = (page: ReactNode) => (
    <AdminLayout title="Journal">{page}</AdminLayout>
);
