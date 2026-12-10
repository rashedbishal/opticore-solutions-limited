import type { ReactNode } from 'react';
import { Head } from '@inertiajs/react';
import StaffLayout from '@/components/Layout/StaffLayout';

interface Props {
    payslips: {
        id: number;
        period: string;
        net: string;
        pay_method: string;
        lines: { label: string; amount: string }[];
    }[];
}

export default function Payslips({ payslips }: Props) {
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
                            className="font-bold text-cyan-500"
                        >
                            {year} yearly statement
                        </a>
                    ),
                )}
            </p>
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
                                {p.period}: {p.net} BDT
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
                                className="mt-2 inline-block font-bold text-cyan-500"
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
