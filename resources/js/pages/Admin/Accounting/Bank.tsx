import type { ReactNode } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import { useState } from 'react';
import { QUIET, QUIET_DANGER } from '@/cms-glass/buttons';
import GlassSelect from '@/cms-glass/GlassSelect';
import AdminLayout from '@/components/Layout/AdminLayout';
import adminRoutes from '@/routes/admin';

const INPUT =
    'rounded-lg border border-white/8 bg-white/4 px-2 py-1.5 text-sm text-white outline-none focus:border-violet-500/50';
const CARD = 'rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-6';
const BUTTON =
    'rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-sm text-zinc-200 disabled:opacity-50';

interface Row {
    id: number;
    date: string;
    description: string;
    amount: string;
}

interface BookLine {
    id: number;
    entry_on: string;
    reference: string;
    description: string;
    amount: string;
}

interface Props {
    unmatched: Row[];
    matched: Row[];
    books: BookLine[];
}

const routes = adminRoutes.accounting.bank;

export default function Bank({ unmatched, matched, books }: Props) {
    const [file, setFile] = useState<File | null>(null);
    const errors = usePage().props.errors as Record<string, string | undefined>;
    const post = (url: string, data: Record<string, number> = {}) =>
        router.post(url, data, { preserveScroll: true });

    return (
        <div className="mx-auto max-w-5xl space-y-6 text-sm text-zinc-300">
            <div className="flex items-center justify-between">
                <h1 className="text-2xl font-bold text-white">
                    Bank reconciliation
                </h1>
                <Link
                    href={adminRoutes.accounting.index.url()}
                    className={QUIET}
                >
                    ← Reports
                </Link>
            </div>

            <div className={`${CARD} flex flex-wrap items-center gap-3`}>
                <input
                    type="file"
                    accept=".csv,.txt"
                    aria-label="Bank statement CSV"
                    onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                />
                <button
                    type="button"
                    className={BUTTON}
                    disabled={!file}
                    onClick={() =>
                        router.post(
                            routes.import.url(),
                            { file },
                            { forceFormData: true, preserveScroll: true },
                        )
                    }
                >
                    Import statement
                </button>
                <button
                    type="button"
                    className={BUTTON}
                    onClick={() => post(routes.auto.url())}
                >
                    Match automatically
                </button>
                <p className="w-full text-xs text-zinc-500">
                    CSV columns: date (2026-12-31 or 31/12/2026), description,
                    amount. Money out is negative.
                </p>
                {(errors.file || errors.match) && (
                    <p className="w-full text-red-400">
                        {errors.file ?? errors.match}
                    </p>
                )}
            </div>

            <div className={CARD}>
                <h2 className="mb-2 text-lg font-bold text-white">
                    On the statement, not matched ({unmatched.length})
                </h2>
                {unmatched.map((row) => {
                    const options = books.filter(
                        (b) => Number(b.amount) === Number(row.amount),
                    );

                    return (
                        <div
                            key={row.id}
                            className="flex flex-wrap items-center gap-3 border-t border-white/5 py-1"
                        >
                            <span className="w-24">{row.date}</span>
                            <span className="flex-1">{row.description}</span>
                            <span className="w-28 text-right">
                                {row.amount}
                            </span>
                            <GlassSelect
                                aria-label={`Match ${row.description}`}
                                value=""
                                disabled={options.length === 0}
                                onChange={(e) =>
                                    e.target.value &&
                                    post(routes.match.url(row.id), {
                                        journal_line_id: Number(e.target.value),
                                    })
                                }
                                className={`${INPUT} w-56`}
                            >
                                <option value="">
                                    {options.length === 0
                                        ? 'Not in the books'
                                        : 'Match with…'}
                                </option>
                                {options.map((b) => (
                                    <option key={b.id} value={b.id}>
                                        {b.entry_on} {b.reference}{' '}
                                        {b.description}
                                    </option>
                                ))}
                            </GlassSelect>
                        </div>
                    );
                })}
            </div>

            <div className={CARD}>
                <h2 className="mb-2 text-lg font-bold text-white">
                    In the books, not on a statement ({books.length})
                </h2>
                {books.map((b) => (
                    <p
                        key={b.id}
                        className="flex flex-wrap gap-x-3 border-t border-white/5 py-1"
                    >
                        <span className="flex-1 sm:w-24 sm:flex-none">
                            {b.entry_on}
                        </span>
                        <span className="order-last w-full sm:order-none sm:w-auto sm:flex-1">
                            {b.reference} {b.description}
                        </span>
                        <span>{b.amount}</span>
                    </p>
                ))}
            </div>

            <div className={CARD}>
                <h2 className="mb-2 text-lg font-bold text-white">Matched</h2>
                {matched.map((row) => (
                    <p
                        key={row.id}
                        className="flex flex-wrap items-center gap-x-3 border-t border-white/5 py-1"
                    >
                        <span className="flex-1 sm:w-24 sm:flex-none">
                            {row.date}
                        </span>
                        <span className="order-last w-full sm:order-none sm:w-auto sm:flex-1">
                            {row.description}
                        </span>
                        <span>{row.amount}</span>
                        <button
                            type="button"
                            className={QUIET_DANGER}
                            onClick={() => post(routes.unmatch.url(row.id))}
                        >
                            Unmatch
                        </button>
                    </p>
                ))}
            </div>
        </div>
    );
}

Bank.layout = (page: ReactNode) => (
    <AdminLayout title="Bank reconciliation">{page}</AdminLayout>
);
