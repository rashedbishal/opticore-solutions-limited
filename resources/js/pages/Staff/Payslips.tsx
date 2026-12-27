import type { ReactNode } from 'react';
import { Head, useForm } from '@inertiajs/react';
import StaffLayout from '@/components/Layout/StaffLayout';

interface Props {
    emailing?: boolean;
    hasPassword?: boolean;
    payslips: {
        id: number;
        period: string;
        net: string;
        pay_method: string;
        lines: { label: string; amount: string }[];
    }[];
}

function EmailPassword({ hasPassword }: { hasPassword: boolean }) {
    const form = useForm({ password: '' });
    const send = (password: string) => {
        form.transform(() => ({ password }));
        form.put('/staff/payslips/password', {
            preserveScroll: true,
            onSuccess: () => form.reset(),
        });
    };

    return (
        <form
            onSubmit={(e) => {
                e.preventDefault();
                send(form.data.password);
            }}
            className="mt-4 max-w-md space-y-2 text-sm"
        >
            <label htmlFor="payslip_password" className="block">
                {hasPassword
                    ? 'Payslips are emailed to you as locked PDFs. Set a new password here.'
                    : 'To get payslips by email, choose a password for the PDF. Do not reuse your sign-in password.'}
            </label>
            <input
                id="payslip_password"
                type="password"
                autoComplete="new-password"
                value={form.data.password}
                onChange={(e) => form.setData('password', e.target.value)}
                className="w-full rounded-xl border border-theme bg-theme-surface px-3 py-2"
            />
            {form.errors.password && (
                <p className="text-xs text-red-500">{form.errors.password}</p>
            )}
            <button
                type="submit"
                disabled={form.processing || form.data.password.length < 8}
                className="rounded-xl border border-theme px-4 py-2 text-xs font-bold disabled:opacity-50"
            >
                Save password
            </button>
            {hasPassword && (
                <button
                    type="button"
                    onClick={() => send('')}
                    className="ml-3 text-xs font-bold text-cyan-700 dark:text-cyan-400"
                >
                    Stop emailing them
                </button>
            )}
        </form>
    );
}

export default function Payslips({
    payslips,
    emailing = false,
    hasPassword = false,
}: Props) {
    return (
        <>
            <Head title="My payslips" />
            <h1 className="text-3xl font-black">My payslips</h1>
            <p className="mt-2 flex flex-wrap gap-3 text-sm">
                {[...new Set(payslips.map((p) => p.period.slice(0, 4)))].map(
                    (year) => (
                        <a
                            key={year}
                            href={`/staff/payslips/statement/${year}`}
                            className="font-bold text-cyan-700 dark:text-cyan-400"
                        >
                            {year} yearly statement
                        </a>
                    ),
                )}
            </p>
            {emailing && <EmailPassword hasPassword={hasPassword} />}
            {payslips.length === 0 ? (
                <p className="mt-4 text-sm text-theme-muted">
                    Nothing yet. Payslips appear here once the month is paid.
                </p>
            ) : (
                <ul className="mt-6 space-y-3">
                    {payslips.map((p) => (
                        <li
                            key={p.id}
                            className="neo-panel rounded-2xl p-5 text-sm"
                        >
                            <p className="text-lg font-black">
                                {p.period}:{' '}
                                {Number(p.net).toLocaleString('en-US', {
                                    minimumFractionDigits: 2,
                                })}{' '}
                                BDT
                            </p>
                            <ul className="mt-2 space-y-1">
                                {p.lines.map((l) => (
                                    <li key={l.label}>
                                        {l.label}: {l.amount}
                                    </li>
                                ))}
                            </ul>
                            <a
                                href={`/staff/payslips/${p.id}/pdf`}
                                className="mt-2 inline-block font-bold text-cyan-700 dark:text-cyan-400"
                            >
                                Download PDF
                            </a>
                            <p className="mt-2 text-xs text-theme-muted">
                                Paid by {p.pay_method}
                            </p>
                        </li>
                    ))}
                </ul>
            )}
        </>
    );
}

Payslips.layout = (page: ReactNode) => <StaffLayout>{page}</StaffLayout>;
