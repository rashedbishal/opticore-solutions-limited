import type { Paging } from '@/components/Admin/PageLinks';
import type { ReactNode } from 'react';
import { Link, router, useForm } from '@inertiajs/react';
import { useState } from 'react';
import { QUIET, QUIET_SMALL } from '@/cms-glass/buttons';
import GlassDate from '@/cms-glass/GlassDate';
import GlassSelect from '@/cms-glass/GlassSelect';
import PageLinks from '@/components/Admin/PageLinks';
import AdminLayout from '@/components/Layout/AdminLayout';

interface Row {
    id: number;
    employee: string | null;
    kind: string;
    subject: string;
    details: string;
    issued_on: string;
    issued_by: string;
    seen: string | null;
    response: string | null;
    withdrawn: string | null;
}

const FIELD =
    'rounded-lg border border-white/8 bg-[#060c1a] px-3 py-2 text-sm text-white';
const CARD = 'rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-5';

function Record({ row }: { row: Row }) {
    const [reason, setReason] = useState('');

    return (
        <li className={`${CARD} text-sm text-zinc-300`}>
            <p className="font-bold text-white">
                {row.employee} · {row.kind} · {row.subject}
            </p>
            <p className="mt-1 whitespace-pre-line">{row.details}</p>
            <p className="mt-2 text-xs text-zinc-500">
                {row.issued_on} by {row.issued_by} ·{' '}
                {row.seen ? `read ${row.seen}` : 'not read yet'}
            </p>
            {row.response && (
                <p className="mt-1 text-amber-300">Reply: {row.response}</p>
            )}
            {row.withdrawn ? (
                <p className="mt-1 text-emerald-400">
                    Withdrawn: {row.withdrawn}
                </p>
            ) : (
                <div className="mt-2 flex flex-wrap gap-2">
                    <input
                        aria-label="Why it is withdrawn"
                        placeholder="Reason to withdraw"
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        className={FIELD}
                    />
                    <button
                        type="button"
                        disabled={!reason}
                        onClick={() =>
                            router.post(
                                `/admin/employees/discipline/${row.id}/withdraw`,
                                { reason },
                                { preserveScroll: true },
                            )
                        }
                        className={QUIET_SMALL}
                    >
                        Withdraw
                    </button>
                </div>
            )}
        </li>
    );
}

export default function Discipline({
    records,
    paging,
    employees,
    kinds,
}: {
    records: Row[];
    paging: Paging;
    employees: { id: number; name: string }[];
    kinds: Record<string, string>;
}) {
    const form = useForm({
        employee_id: '',
        kind: 'verbal',
        subject: '',
        details: '',
        issued_on: new Date().toLocaleDateString('en-CA'),
    });

    return (
        <div className="mx-auto max-w-3xl space-y-5">
            <Link href="/admin/employees" className={QUIET}>
                ← Employees
            </Link>
            <h1 className="text-2xl font-bold text-white">Warnings</h1>

            <form
                onSubmit={(e) => {
                    e.preventDefault();
                    form.post('/admin/employees/discipline', {
                        preserveScroll: true,
                        onSuccess: () => form.reset(),
                    });
                }}
                className={`${CARD} grid gap-3 sm:grid-cols-2`}
            >
                <GlassSelect
                    aria-label="Employee"
                    value={form.data.employee_id}
                    onChange={(e) =>
                        form.setData('employee_id', e.target.value)
                    }
                    className={FIELD}
                >
                    <option value="">Choose a person…</option>
                    {employees.map((e) => (
                        <option key={e.id} value={e.id}>
                            {e.name}
                        </option>
                    ))}
                </GlassSelect>
                <GlassSelect
                    aria-label="Kind"
                    value={form.data.kind}
                    onChange={(e) => form.setData('kind', e.target.value)}
                    className={FIELD}
                >
                    {Object.entries(kinds).map(([value, label]) => (
                        <option key={value} value={value}>
                            {label}
                        </option>
                    ))}
                </GlassSelect>
                <input
                    aria-label="Subject"
                    placeholder="Subject"
                    value={form.data.subject}
                    onChange={(e) => form.setData('subject', e.target.value)}
                    className={FIELD}
                />
                <GlassDate
                    aria-label="Date"
                    type="date"
                    value={form.data.issued_on}
                    onChange={(e) => form.setData('issued_on', e.target.value)}
                    className={FIELD}
                />
                <textarea
                    aria-label="Details"
                    placeholder="What happened, and what is expected"
                    rows={4}
                    value={form.data.details}
                    onChange={(e) => form.setData('details', e.target.value)}
                    className={`${FIELD} sm:col-span-2`}
                />
                {Object.values(form.errors).map((message) => (
                    <p key={message} className="text-xs text-red-400">
                        {message}
                    </p>
                ))}
                <button
                    type="submit"
                    disabled={
                        form.processing ||
                        !form.data.employee_id ||
                        !form.data.subject ||
                        !form.data.details
                    }
                    className="rounded-lg border border-white/10 px-3 py-2 text-sm text-zinc-200 disabled:opacity-40 sm:col-span-2"
                >
                    Record it
                </button>
            </form>
            <ul className="space-y-3">
                {records.map((row) => (
                    <Record key={row.id} row={row} />
                ))}
            </ul>
            <PageLinks paging={paging} noun="warnings" />
        </div>
    );
}

Discipline.layout = (page: ReactNode) => (
    <AdminLayout title="Warnings" showErrors>
        {page}
    </AdminLayout>
);
