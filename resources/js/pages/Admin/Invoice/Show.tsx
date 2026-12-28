import type { FormEventHandler, ReactNode } from 'react';
import { Link, router, useForm } from '@inertiajs/react';
import { useState } from 'react';
import { QUIET, QUIET_SMALL } from '@/cms-glass/buttons';
import GlassDate from '@/cms-glass/GlassDate';
import GlassSelect from '@/cms-glass/GlassSelect';
import HistoryLink from '@/components/Admin/HistoryLink';
import AdminLayout from '@/components/Layout/AdminLayout';
import StatusChip from '@/components/UI/StatusChip';
import adminRoutes from '@/routes/admin';

const INPUT =
    'block w-full rounded-lg border border-white/8 bg-white/4 px-3 py-2 text-sm text-white placeholder-white/20 outline-none focus:border-violet-500/50';
const LABEL =
    'mb-1 block font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/70 uppercase';
const CARD = 'rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-6';
const PRIMARY =
    'rounded-lg border border-violet-400/30 bg-violet-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50';
const SECONDARY =
    'rounded-lg border border-white/10 bg-white/[0.04] px-4 py-2 text-sm text-zinc-200 disabled:opacity-50';

interface Props {
    invoice: {
        id: string;
        reference: string | null;
        label: string;
        status: string;
        currency: string;
        amount: string;
        vat_amount: string;
        paid_amount: string;
        tax_withheld_amount: string;
        outstanding: string;
        due_on: string | null;
        issued_at: string | null;
        overdue: boolean;
        company: { name: string; phone: string | null };
        order: string;
        credited_amount?: string | null;
        exchange_rate?: string | null;
        disputed_reason?: string | null;
        credit_notes?: {
            id: string;
            reference: string | null;
            amount: string;
            reason: string;
            status: string;
        }[];
    };
    payments: {
        id: string;
        receipt: string;
        method: string;
        amount: string;
        tax_withheld: string;
        received_on: string;
        note: string | null;
        has_certificate: boolean;
        recorded_by: string | null;
    }[];
    defaultDueDays: number;
}

function Adjustments({ invoice }: { invoice: Props['invoice'] }) {
    const [amount, setAmount] = useState('');
    const [reason, setReason] = useState('');
    const open = ['issued', 'partially_paid'].includes(invoice.status);
    const send = (
        method: 'post' | 'put',
        url: string,
        data: Record<string, string | boolean>,
    ) => router[method](url, data, { preserveScroll: true });
    const notes = invoice.credit_notes ?? [];

    if (!open && notes.length === 0) {
        return null;
    }

    return (
        <div className={`${CARD} space-y-3 text-sm text-zinc-300`}>
            <h2 className="text-lg font-bold text-white">
                Disputes and credit notes
            </h2>
            {invoice.disputed_reason && (
                <p className="text-amber-300">
                    Disputed: {invoice.disputed_reason}. Reminders are paused.
                </p>
            )}
            {notes.map((n) => (
                <p key={n.id}>
                    {n.reference ?? 'Credit note'}: {n.amount} · {n.reason} ·{' '}
                    <StatusChip status={n.status} />
                    {n.status === 'pending' &&
                        [true, false].map((approve) => (
                            <button
                                key={String(approve)}
                                type="button"
                                className={`${SECONDARY} ml-2`}
                                onClick={() =>
                                    send(
                                        'post',
                                        adminRoutes.invoices.creditNotes.decide.url(
                                            n.id,
                                        ),
                                        { approve },
                                    )
                                }
                            >
                                {approve ? 'Approve' : 'Reject'}
                            </button>
                        ))}
                </p>
            ))}
            {open && (
                <div className="flex flex-wrap gap-2">
                    <input
                        aria-label="Credit amount"
                        placeholder="Credit amount"
                        type="number"
                        min="0.01"
                        step="0.01"
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                        className={`${INPUT} !w-36`}
                    />
                    <input
                        aria-label="Reason"
                        placeholder="Reason"
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        className={`${INPUT} !w-64`}
                    />
                    <button
                        type="button"
                        className={SECONDARY}
                        disabled={!amount || !reason}
                        onClick={() =>
                            send(
                                'post',
                                adminRoutes.invoices.creditNotes.store.url(
                                    invoice.id,
                                ),
                                { amount, reason },
                            )
                        }
                    >
                        Give credit
                    </button>
                    <button
                        type="button"
                        className={SECONDARY}
                        disabled={!invoice.disputed_reason && !reason}
                        onClick={() =>
                            send(
                                'put',
                                adminRoutes.invoices.dispute.url(invoice.id),
                                {
                                    reason: invoice.disputed_reason
                                        ? ''
                                        : reason,
                                },
                            )
                        }
                    >
                        {invoice.disputed_reason
                            ? 'Close dispute'
                            : 'Mark as disputed'}
                    </button>
                </div>
            )}
        </div>
    );
}

export default function InvoiceShow({
    invoice,
    payments,
    defaultDueDays,
}: Props) {
    const [dueOn, setDueOn] = useState('');
    const [rate, setRate] = useState('');
    const pay = useForm<{
        method: string;
        amount: string;
        tax_withheld: string;
        received_on: string;
        note: string;
        certificate: File | null;
    }>({
        method: 'bank_transfer',
        amount: invoice.outstanding,
        tax_withheld: '',
        received_on: new Date().toISOString().slice(0, 10),
        note: '',
        certificate: null,
    });
    const errors = pay.errors as Record<string, string | undefined>;
    const canPay = ['issued', 'partially_paid'].includes(invoice.status);
    const withheld = Number(pay.data.tax_withheld) > 0;

    const submitPayment: FormEventHandler = (e) => {
        e.preventDefault();
        pay.post(adminRoutes.invoices.payments.store.url(invoice.id), {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => pay.reset('certificate', 'note', 'tax_withheld'),
        });
    };

    return (
        <div className="mx-auto max-w-4xl space-y-6">
            <div>
                <p className="font-mono text-xs text-violet-300">
                    {invoice.reference ?? 'Draft invoice'} · order{' '}
                    {invoice.order}
                </p>
                <h1 className="text-2xl font-bold text-white">
                    {invoice.label} — {invoice.company.name}
                </h1>
                <HistoryLink type="invoice" id={invoice.id} />
                <p className="text-sm text-zinc-400 capitalize">
                    {invoice.status.replace('_', ' ')}
                    {invoice.due_on && ` · due ${invoice.due_on}`}
                    {invoice.overdue && ' · OVERDUE'}
                </p>
            </div>

            {[errors.invoice, errors.due_on].filter(Boolean).map((message) => (
                <p
                    key={message}
                    className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300"
                >
                    {message}
                </p>
            ))}

            <div className={`${CARD} grid gap-4 sm:grid-cols-4`}>
                {[
                    ['Amount', invoice.amount],
                    ['VAT inside', invoice.vat_amount],
                    ['Received', invoice.paid_amount],
                    ['Tax withheld', invoice.tax_withheld_amount],
                ].map(([label, value]) => (
                    <div key={label}>
                        <p className="text-xs text-zinc-500">{label}</p>
                        <p className="text-lg font-bold text-white">
                            {value} {invoice.currency}
                        </p>
                    </div>
                ))}
                <div className="col-span-full border-t border-white/10 pt-3">
                    <p className="text-xs text-zinc-500">Still owed</p>
                    <p className="text-2xl font-black text-white">
                        {invoice.outstanding} {invoice.currency}
                    </p>
                </div>
            </div>

            {invoice.status === 'draft' && (
                <div className={`${CARD} space-y-3`}>
                    <h2 className="text-lg font-bold text-white">
                        Review and issue
                    </h2>
                    <p className="text-sm text-zinc-400">
                        Issuing gives it an invoice number and emails the
                        client. Leave the date empty for {defaultDueDays} days
                        from today.
                    </p>
                    <div className="flex flex-wrap gap-3">
                        <GlassDate
                            type="date"
                            aria-label="Due date"
                            value={dueOn}
                            onChange={(e) => setDueOn(e.target.value)}
                            className={`${INPUT} !w-48`}
                        />
                        {invoice.currency !== 'BDT' && (
                            <input
                                type="number"
                                min="0"
                                step="0.000001"
                                aria-label={`BDT for one ${invoice.currency}`}
                                placeholder={`BDT for 1 ${invoice.currency}`}
                                value={rate}
                                onChange={(e) => setRate(e.target.value)}
                                className={`${INPUT} !w-48`}
                            />
                        )}
                        <button
                            type="button"
                            className={PRIMARY}
                            onClick={() =>
                                router.post(
                                    adminRoutes.invoices.issue.url(invoice.id),
                                    {
                                        ...(dueOn ? { due_on: dueOn } : {}),
                                        ...(rate
                                            ? { exchange_rate: rate }
                                            : {}),
                                    },
                                    { preserveScroll: true },
                                )
                            }
                        >
                            Issue invoice
                        </button>
                        <button
                            type="button"
                            className={SECONDARY}
                            onClick={() =>
                                router.post(
                                    adminRoutes.invoices.void.url(invoice.id),
                                    {},
                                    { preserveScroll: true },
                                )
                            }
                        >
                            Cancel invoice
                        </button>
                    </div>
                </div>
            )}

            <Adjustments invoice={invoice} />

            {canPay && (
                <form onSubmit={submitPayment} className={`${CARD} space-y-4`}>
                    <h2 className="text-lg font-bold text-white">
                        Record a payment
                    </h2>
                    <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                            <label htmlFor="pay_method" className={LABEL}>
                                How it was paid
                            </label>
                            <GlassSelect
                                id="pay_method"
                                value={pay.data.method}
                                onChange={(e) =>
                                    pay.setData('method', e.target.value)
                                }
                                className={INPUT}
                            >
                                <option value="bank_transfer">
                                    Bank transfer
                                </option>
                                <option value="cash">Cash</option>
                                <option value="online">Online</option>
                            </GlassSelect>
                            {errors.method && (
                                <p className="mt-1 text-xs text-red-400">
                                    {errors.method}
                                </p>
                            )}
                        </div>
                        <div>
                            <label htmlFor="pay_date" className={LABEL}>
                                Date received
                            </label>
                            <GlassDate
                                id="pay_date"
                                type="date"
                                value={pay.data.received_on}
                                onChange={(e) =>
                                    pay.setData('received_on', e.target.value)
                                }
                                className={INPUT}
                            />
                        </div>
                        <div>
                            <label htmlFor="pay_amount" className={LABEL}>
                                Money received
                            </label>
                            <input
                                id="pay_amount"
                                type="number"
                                step="0.01"
                                min="0"
                                value={pay.data.amount}
                                onChange={(e) =>
                                    pay.setData('amount', e.target.value)
                                }
                                className={INPUT}
                            />
                            {errors.amount && (
                                <p className="mt-1 text-xs text-red-400">
                                    {errors.amount}
                                </p>
                            )}
                        </div>
                        <div>
                            <label htmlFor="pay_tax" className={LABEL}>
                                Tax the client withheld (if any)
                            </label>
                            <input
                                id="pay_tax"
                                type="number"
                                step="0.01"
                                min="0"
                                value={pay.data.tax_withheld}
                                onChange={(e) =>
                                    pay.setData('tax_withheld', e.target.value)
                                }
                                className={INPUT}
                            />
                        </div>
                        {withheld && (
                            <div className="sm:col-span-2">
                                <label
                                    htmlFor="pay_certificate"
                                    className={LABEL}
                                >
                                    Tax deduction certificate (PDF or image)
                                </label>
                                <input
                                    id="pay_certificate"
                                    type="file"
                                    accept=".pdf,.jpg,.jpeg,.png"
                                    onChange={(e) =>
                                        pay.setData(
                                            'certificate',
                                            e.target.files?.[0] ?? null,
                                        )
                                    }
                                    className={INPUT}
                                />
                                {errors.certificate && (
                                    <p className="mt-1 text-xs text-red-400">
                                        {errors.certificate}
                                    </p>
                                )}
                            </div>
                        )}
                        <div className="sm:col-span-2">
                            <label htmlFor="pay_note" className={LABEL}>
                                Note (bank reference, who paid…)
                            </label>
                            <input
                                id="pay_note"
                                type="text"
                                value={pay.data.note}
                                onChange={(e) =>
                                    pay.setData('note', e.target.value)
                                }
                                className={INPUT}
                            />
                        </div>
                    </div>
                    <button
                        type="submit"
                        disabled={pay.processing}
                        className={PRIMARY}
                    >
                        Record payment and send receipt
                    </button>
                </form>
            )}

            <div className={CARD}>
                <h2 className="mb-3 text-lg font-bold text-white">Payments</h2>
                {payments.length === 0 ? (
                    <p className="text-sm text-zinc-500">
                        Nothing received yet.
                    </p>
                ) : (
                    <ul className="space-y-2 text-sm text-zinc-300">
                        {payments.map((payment) => (
                            <li key={payment.id}>
                                {payment.receipt} · {payment.amount}{' '}
                                {invoice.currency} ·{' '}
                                {payment.method.replace('_', ' ')} ·{' '}
                                {payment.received_on}
                                {Number(payment.tax_withheld) > 0 &&
                                    ` · tax withheld ${payment.tax_withheld}`}
                                {payment.recorded_by &&
                                    ` · by ${payment.recorded_by}`}
                                {payment.note && ` · ${payment.note}`}
                                {' · '}
                                <a
                                    className={QUIET_SMALL}
                                    href={adminRoutes.invoices.payments.receipt.url(
                                        {
                                            invoice: invoice.id,
                                            payment: payment.id,
                                        },
                                    )}
                                >
                                    Receipt
                                </a>
                                {payment.has_certificate && (
                                    <>
                                        {' · '}
                                        <a
                                            className={QUIET_SMALL}
                                            href={adminRoutes.invoices.payments.certificate.url(
                                                {
                                                    invoice: invoice.id,
                                                    payment: payment.id,
                                                },
                                            )}
                                        >
                                            Tax certificate
                                        </a>
                                    </>
                                )}
                            </li>
                        ))}
                    </ul>
                )}
            </div>

            <div className="flex gap-4 text-sm">
                {invoice.status !== 'draft' && (
                    <a
                        className={QUIET}
                        href={adminRoutes.invoices.pdf.url(invoice.id)}
                    >
                        Download invoice PDF
                    </a>
                )}
                <Link href={adminRoutes.invoices.index.url()} className={QUIET}>
                    ← All invoices
                </Link>
            </div>
        </div>
    );
}

InvoiceShow.layout = (page: ReactNode) => (
    <AdminLayout title="Invoice">{page}</AdminLayout>
);
