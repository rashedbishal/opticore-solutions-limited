import type { FormEventHandler, ReactNode } from 'react';
import { Link, router, useForm } from '@inertiajs/react';
import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import GlassSelect from '@/cms-glass/GlassSelect';
import { AddAction } from '@/components/Admin/RowActions';
import AdminLayout from '@/components/Layout/AdminLayout';
import StatusChip from '@/components/UI/StatusChip';
import adminRoutes from '@/routes/admin';

const INPUT =
    'block w-full rounded-lg border border-white/8 bg-white/4 px-3 py-2 text-sm text-white placeholder-white/20 outline-none focus:border-violet-500/50 disabled:opacity-60';
const LABEL =
    'mb-1 block font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/70 uppercase';
const CARD = 'rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-6';
const PRIMARY =
    'rounded-lg border border-violet-400/30 bg-violet-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50';
const SECONDARY =
    'rounded-lg border border-white/10 bg-white/[0.04] px-4 py-2 text-sm text-zinc-200 disabled:opacity-50';

interface Line {
    description: string;
    quantity: string | number;
    unit_price: string | number;
    amount?: string;
}

interface Term {
    label: string;
    percent: string | number;
    due_days?: string | number | null;
}

interface VersionData {
    version: number;
    currency: string;
    lines: Line[];
    discount_percent: string;
    vat_rate: string;
    prices_include_vat: boolean;
    payment_terms: Term[];
    terms: string | null;
    notes: string | null;
    scope?: string | null;
    assumptions?: string | null;
    exclusions?: string | null;
    deliverables_text?: string | null;
    revisions_included?: number | null;
    estimated_delivery_days: number | null;
    delivery_confirmed?: string | null;
    can_confirm_delivery?: boolean;
    valid_days: number;
    subtotal: string;
    discount_amount: string;
    vat_amount: string;
    total: string;
    sent_at: string | null;
    valid_until: string | null;
}

interface Props {
    orderRequest: {
        id: string;
        reference: string;
        service: string;
        company: string;
        summary: { label: string; answer: string }[];
        quick_response?: boolean;
    };
    quotation: {
        id: string;
        reference: string;
        status: string;
        current_version: number;
        created_by: string | null;
        rejection_reason: string | null;
        renewal_requested: boolean;
        service_order: string | null;
    } | null;
    version: VersionData | null;
    versions: {
        version: number;
        total: string;
        currency: string;
        sent_at: string | null;
    }[];
    approval: {
        status: string;
        reason: string | null;
        can_decide: boolean;
        decisions: { by: string; status: string; comment: string | null }[];
    } | null;
    defaults: {
        /** One line per requested service, prefilled for a new quotation. */
        lines?: Line[];
        currencies: string[];
        vat_rate: number;
        prices_include_vat: boolean;
        valid_days: number;
        terms: string;
        max_discount_percent: number;
        approval_over_amount: Record<string, number>;
    };
}

const STATUS: Record<string, string> = {
    draft: 'Draft',
    pending_approval: 'Waiting for a Super Admin',
    sent: 'Sent to the client',
    approved: 'Approved by the client',
    rejected: 'Rejected by the client',
    expired: 'Expired',
};

export default function QuotationEdit({
    orderRequest,
    quotation,
    version,
    versions,
    approval,
    defaults,
}: Props) {
    const editable = quotation === null || quotation.status === 'draft';

    const { data, setData, post, put, processing, errors, isDirty } = useForm({
        currency: version?.currency ?? defaults.currencies[0],
        lines: (version?.lines ??
            (defaults.lines?.length
                ? defaults.lines
                : [{ description: '', quantity: 1, unit_price: 0 }])) as Line[],
        discount_percent: version?.discount_percent ?? '0',
        vat_rate: version?.vat_rate ?? String(defaults.vat_rate),
        prices_include_vat:
            version?.prices_include_vat ?? defaults.prices_include_vat,
        payment_terms: (version?.payment_terms ?? [
            { label: 'Full payment on approval', percent: 100 },
        ]) as Term[],
        terms: version?.terms ?? defaults.terms,
        notes: version?.notes ?? '',
        scope: version?.scope ?? '',
        assumptions: version?.assumptions ?? '',
        exclusions: version?.exclusions ?? '',
        deliverables_text: version?.deliverables_text ?? '',
        revisions_included:
            version?.revisions_included === null ||
            version?.revisions_included === undefined
                ? ''
                : String(version.revisions_included),
        estimated_delivery_days:
            version?.estimated_delivery_days === null ||
            version?.estimated_delivery_days === undefined
                ? ''
                : String(version.estimated_delivery_days),
        valid_days: String(version?.valid_days ?? defaults.valid_days),
    });

    const wording = useForm({
        terms: version?.terms ?? '',
        notes: version?.notes ?? '',
    });
    const [comment, setComment] = useState('');

    const errorMap = errors as Record<string, string | undefined>;
    const messages = Object.values(errorMap).filter(Boolean) as string[];
    const args = quotation
        ? { order_request: orderRequest.id, quotation: quotation.id }
        : { order_request: orderRequest.id };
    const q = adminRoutes.orderRequests.quotations;

    const save: FormEventHandler = (e) => {
        e.preventDefault();

        if (quotation) {
            put(
                q.update.url(
                    args as { order_request: string; quotation: string },
                ),
                { preserveScroll: true },
            );
        } else {
            post(q.store.url(args));
        }
    };

    const action = (
        route: {
            url: (a: { order_request: string; quotation: string }) => string;
        },
        payload: Record<string, string> = {},
    ) =>
        router.post(
            route.url(args as { order_request: string; quotation: string }),
            payload,
            {
                preserveScroll: true,
            },
        );

    const setLine = (index: number, patch: Partial<Line>) =>
        setData(
            'lines',
            data.lines.map((line, i) =>
                i === index ? { ...line, ...patch } : line,
            ),
        );

    const setTerm = (index: number, patch: Partial<Term>) =>
        setData(
            'payment_terms',
            data.payment_terms.map((term, i) =>
                i === index ? { ...term, ...patch } : term,
            ),
        );

    const percentTotal = data.payment_terms.reduce(
        (sum, term) => sum + Number(term.percent || 0),
        0,
    );

    return (
        <form onSubmit={save} className="mx-auto max-w-4xl space-y-6">
            <div>
                <p className="font-mono text-xs text-violet-300">
                    {quotation?.reference ?? 'New quotation'} · for{' '}
                    {orderRequest.reference}
                </p>
                <h1 className="text-2xl font-bold text-white">
                    {orderRequest.service} for {orderRequest.company}
                </h1>
                {orderRequest.quick_response && (
                    <p className="mt-1 text-sm text-amber-300">
                        The client asked for a quick response. Decide whether to
                        charge extra; if so, add it as a line.
                    </p>
                )}
                {quotation && (
                    <p className="text-sm text-zinc-400">
                        <StatusChip
                            status={quotation.status}
                            label={STATUS[quotation.status]}
                        />{' '}
                        · version {quotation.current_version}
                        {version?.valid_until &&
                            ` · valid until ${version.valid_until}`}
                    </p>
                )}
            </div>

            {messages.length > 0 && (
                <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
                    {messages.map((message) => (
                        <p key={message}>{message}</p>
                    ))}
                </div>
            )}

            {quotation?.status === 'rejected' && (
                <div className={CARD}>
                    <p className="text-sm text-amber-300">
                        The client rejected this quotation
                        {quotation.rejection_reason
                            ? `: ${quotation.rejection_reason}`
                            : '.'}
                    </p>
                </div>
            )}
            {quotation?.status === 'expired' && (
                <div className={CARD}>
                    <p className="text-sm text-amber-300">
                        This quotation expired.
                        {quotation.renewal_requested &&
                            ' The client asked for a renewal.'}
                    </p>
                </div>
            )}
            {quotation?.status === 'approved' && (
                <div className={CARD}>
                    <p className="text-sm text-emerald-300">
                        Approved by the client. Order{' '}
                        {quotation.service_order ?? ''} was created.
                    </p>
                </div>
            )}

            {approval && (
                <div className={`${CARD} space-y-3`}>
                    <h2 className="text-lg font-bold text-white">
                        Approval needed
                    </h2>
                    <p className="text-sm text-zinc-300">{approval.reason}</p>
                    <p className="text-sm text-zinc-400">
                        Status: <StatusChip status={approval.status} />
                    </p>
                    {approval.decisions.map((decision, i) => (
                        <p key={i} className="text-xs text-zinc-500">
                            {decision.by}:{' '}
                            <StatusChip status={decision.status} />
                            {decision.comment ? ` — ${decision.comment}` : ''}
                        </p>
                    ))}
                    {approval.can_decide && (
                        <div className="space-y-2">
                            <input
                                aria-label="Comment (optional)"
                                value={comment}
                                onChange={(e) => setComment(e.target.value)}
                                placeholder="Comment (optional)"
                                className={INPUT}
                            />
                            <div className="flex gap-3">
                                <button
                                    type="button"
                                    className={PRIMARY}
                                    onClick={() =>
                                        action(q.decide, {
                                            decision: 'approve',
                                            comment,
                                        })
                                    }
                                >
                                    Approve
                                </button>
                                <button
                                    type="button"
                                    className={SECONDARY}
                                    onClick={() =>
                                        action(q.decide, {
                                            decision: 'reject',
                                            comment,
                                        })
                                    }
                                >
                                    Reject
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            )}

            <div className={CARD}>
                <h2 className="mb-3 text-lg font-bold text-white">
                    What the client asked for
                </h2>
                <dl className="grid gap-3 sm:grid-cols-2">
                    {orderRequest.summary.map((row) => (
                        <div key={row.label}>
                            <dt className="text-xs text-zinc-500">
                                {row.label}
                            </dt>
                            <dd className="text-sm whitespace-pre-line text-zinc-200">
                                {row.answer}
                            </dd>
                        </div>
                    ))}
                </dl>
            </div>

            <div className={`${CARD} space-y-4`}>
                <div className="flex items-center justify-between">
                    <h2 className="text-lg font-bold text-white">Price</h2>
                    <GlassSelect
                        value={data.currency}
                        disabled={!editable}
                        onChange={(e) => setData('currency', e.target.value)}
                        aria-label="Currency"
                        className={`${INPUT} !w-28`}
                    >
                        {defaults.currencies.map((currency) => (
                            <option key={currency}>{currency}</option>
                        ))}
                    </GlassSelect>
                </div>

                {data.lines.map((line, index) => (
                    <div
                        key={index}
                        className="grid gap-2 sm:grid-cols-[3fr_1fr_1fr_auto]"
                    >
                        <input
                            value={line.description}
                            disabled={!editable}
                            onChange={(e) =>
                                setLine(index, { description: e.target.value })
                            }
                            placeholder="What is being sold"
                            aria-label={`Line ${index + 1} description`}
                            className={INPUT}
                        />
                        <input
                            type="number"
                            step="any"
                            value={line.quantity}
                            disabled={!editable}
                            onChange={(e) =>
                                setLine(index, { quantity: e.target.value })
                            }
                            aria-label={`Line ${index + 1} quantity`}
                            className={INPUT}
                        />
                        <input
                            type="number"
                            step="any"
                            value={line.unit_price}
                            disabled={!editable}
                            onChange={(e) =>
                                setLine(index, { unit_price: e.target.value })
                            }
                            aria-label={`Line ${index + 1} unit price`}
                            className={INPUT}
                        />
                        {editable && (
                            <button
                                type="button"
                                aria-label={`Remove line ${index + 1}`}
                                onClick={() =>
                                    setData(
                                        'lines',
                                        data.lines.filter(
                                            (_, i) => i !== index,
                                        ),
                                    )
                                }
                                className="justify-self-end rounded p-2 text-red-400 hover:bg-red-500/10"
                            >
                                <Trash2 className="h-4 w-4" />
                            </button>
                        )}
                    </div>
                ))}
                {editable && (
                    <AddAction
                        label="Add a line"
                        onClick={() =>
                            setData('lines', [
                                ...data.lines,
                                { description: '', quantity: 1, unit_price: 0 },
                            ])
                        }
                    />
                )}

                <div className="grid gap-4 sm:grid-cols-3">
                    <div>
                        <label className={LABEL}>
                            Discount % (over {defaults.max_discount_percent}%
                            needs approval)
                        </label>
                        <input
                            aria-label="Discount %"
                            type="number"
                            step="any"
                            value={data.discount_percent}
                            disabled={!editable}
                            onChange={(e) =>
                                setData('discount_percent', e.target.value)
                            }
                            className={INPUT}
                        />
                    </div>
                    <div>
                        <label htmlFor="quotation-edit-vat" className={LABEL}>
                            VAT %
                        </label>
                        <input
                            id="quotation-edit-vat"
                            aria-label="VAT %"
                            type="number"
                            step="any"
                            value={data.vat_rate}
                            disabled={!editable}
                            onChange={(e) =>
                                setData('vat_rate', e.target.value)
                            }
                            className={INPUT}
                        />
                    </div>
                    <label className="flex items-center gap-3 self-end pb-2 text-sm text-zinc-300">
                        <input
                            type="checkbox"
                            checked={data.prices_include_vat}
                            disabled={!editable}
                            onChange={(e) =>
                                setData('prices_include_vat', e.target.checked)
                            }
                            className="h-4 w-4 accent-violet-500"
                        />
                        Prices include VAT
                    </label>
                </div>

                {version && (
                    <dl className="ml-auto max-w-xs space-y-1 text-sm text-zinc-300">
                        <div className="flex justify-between">
                            <dt>Subtotal</dt>
                            <dd>{version.subtotal}</dd>
                        </div>
                        <div className="flex justify-between">
                            <dt>Discount</dt>
                            <dd>−{version.discount_amount}</dd>
                        </div>
                        <div className="flex justify-between">
                            <dt>VAT</dt>
                            <dd>{version.vat_amount}</dd>
                        </div>
                        <div className="flex justify-between border-t border-white/10 pt-1 font-bold text-white">
                            <dt>Total ({version.currency})</dt>
                            <dd>{version.total}</dd>
                        </div>
                        {isDirty && editable && (
                            <p className="text-xs text-amber-300">
                                Save to update these figures.
                            </p>
                        )}
                    </dl>
                )}
            </div>

            <div className={`${CARD} space-y-3`}>
                <h2 className="text-lg font-bold text-white">
                    Payment schedule
                </h2>
                {data.payment_terms.map((term, index) => (
                    <div
                        key={index}
                        className="grid gap-2 sm:grid-cols-[3fr_1fr_1fr_auto]"
                    >
                        <input
                            value={term.label}
                            disabled={!editable}
                            onChange={(e) =>
                                setTerm(index, { label: e.target.value })
                            }
                            aria-label={`Payment ${index + 1} label`}
                            className={INPUT}
                        />
                        <input
                            type="number"
                            step="any"
                            value={term.percent}
                            disabled={!editable}
                            onChange={(e) =>
                                setTerm(index, { percent: e.target.value })
                            }
                            aria-label={`Payment ${index + 1} percent`}
                            className={INPUT}
                        />
                        <input
                            type="number"
                            min={0}
                            placeholder="Days to pay"
                            value={term.due_days ?? ''}
                            disabled={!editable}
                            onChange={(e) =>
                                setTerm(index, { due_days: e.target.value })
                            }
                            aria-label={`Payment ${index + 1} days to pay`}
                            className={INPUT}
                        />
                        {editable && (
                            <button
                                type="button"
                                aria-label={`Remove payment ${index + 1}`}
                                onClick={() =>
                                    setData(
                                        'payment_terms',
                                        data.payment_terms.filter(
                                            (_, i) => i !== index,
                                        ),
                                    )
                                }
                                className="justify-self-end rounded p-2 text-red-400 hover:bg-red-500/10"
                            >
                                <Trash2 className="h-4 w-4" />
                            </button>
                        )}
                    </div>
                ))}
                <p
                    className={`text-xs ${percentTotal === 100 ? 'text-zinc-500' : 'text-amber-300'}`}
                >
                    Adds up to {percentTotal}% (must be 100%)
                </p>
                {editable && (
                    <AddAction
                        label="Add a payment"
                        onClick={() =>
                            setData('payment_terms', [
                                ...data.payment_terms,
                                { label: '', percent: 0 },
                            ])
                        }
                    />
                )}
            </div>

            <div className={`${CARD} grid gap-4 sm:grid-cols-2`}>
                <div>
                    <label
                        htmlFor="quotation-edit-estimated-delivery"
                        className={LABEL}
                    >
                        Estimated delivery (days)
                    </label>
                    <input
                        id="quotation-edit-estimated-delivery"
                        aria-label="Estimated delivery (days)"
                        type="number"
                        value={data.estimated_delivery_days}
                        disabled={!editable}
                        onChange={(e) =>
                            setData('estimated_delivery_days', e.target.value)
                        }
                        className={INPUT}
                    />
                </div>
                <div>
                    <label htmlFor="quotation-edit-valid-for" className={LABEL}>
                        Valid for (days after sending)
                    </label>
                    <input
                        id="quotation-edit-valid-for"
                        aria-label="Valid for (days after sending)"
                        type="number"
                        value={data.valid_days}
                        disabled={!editable}
                        onChange={(e) => setData('valid_days', e.target.value)}
                        className={INPUT}
                    />
                </div>
                <div className="sm:col-span-2">
                    <label htmlFor="quotation-edit-terms" className={LABEL}>
                        Terms
                    </label>
                    <textarea
                        id="quotation-edit-terms"
                        aria-label="Terms"
                        rows={4}
                        value={data.terms}
                        disabled={!editable}
                        onChange={(e) => setData('terms', e.target.value)}
                        className={INPUT}
                    />
                </div>
                {(
                    [
                        ['scope', 'Scope: what we will do'],
                        [
                            'deliverables_text',
                            'Deliverables, formats and quantities',
                        ],
                        ['assumptions', 'Assumptions'],
                        ['exclusions', 'Exclusions: what is not included'],
                    ] as const
                ).map(([field, label]) => (
                    <div key={field} className="sm:col-span-2">
                        <label className={LABEL}>{label}</label>
                        <textarea
                            aria-label={label}
                            rows={3}
                            value={data[field]}
                            disabled={!editable}
                            onChange={(e) => setData(field, e.target.value)}
                            className={INPUT}
                        />
                    </div>
                ))}
                <div>
                    <label
                        htmlFor="quotation-edit-revisions-included"
                        className={LABEL}
                    >
                        Revisions included
                    </label>
                    <input
                        id="quotation-edit-revisions-included"
                        aria-label="Revisions included"
                        type="number"
                        min="0"
                        max="50"
                        value={data.revisions_included}
                        disabled={!editable}
                        onChange={(e) =>
                            setData('revisions_included', e.target.value)
                        }
                        className={INPUT}
                    />
                </div>
                <div className="sm:col-span-2">
                    <label
                        htmlFor="quotation-edit-notes-to-the-client"
                        className={LABEL}
                    >
                        Notes to the client
                    </label>
                    <textarea
                        id="quotation-edit-notes-to-the-client"
                        aria-label="Notes to the client"
                        rows={3}
                        value={data.notes}
                        disabled={!editable}
                        onChange={(e) => setData('notes', e.target.value)}
                        className={INPUT}
                    />
                </div>
            </div>

            <div className="flex flex-wrap gap-3">
                {editable && (
                    <button
                        type="submit"
                        disabled={processing}
                        className={PRIMARY}
                    >
                        {quotation ? 'Save draft' : 'Create quotation'}
                    </button>
                )}
                {quotation &&
                    version?.estimated_delivery_days != null &&
                    !version.delivery_confirmed &&
                    (quotation.status === 'draft' ||
                        quotation.status === 'pending_approval') && (
                        <span className="text-sm text-amber-300">
                            The delivery time ({version.estimated_delivery_days}{' '}
                            days) must be confirmed by a Team Leader or project
                            manager before sending.{' '}
                            {version.can_confirm_delivery && (
                                <button
                                    type="button"
                                    className={SECONDARY}
                                    onClick={() =>
                                        router.post(
                                            `/admin/order-requests/${orderRequest.id}/quotations/${quotation.id}/confirm-delivery`,
                                            {},
                                            { preserveScroll: true },
                                        )
                                    }
                                >
                                    Confirm it
                                </button>
                            )}
                        </span>
                    )}
                {version?.delivery_confirmed && (
                    <span className="text-sm text-emerald-400">
                        Delivery time confirmed {version.delivery_confirmed}.
                    </span>
                )}
                {quotation &&
                    (quotation.status === 'draft' ||
                        quotation.status === 'pending_approval') && (
                        <button
                            type="button"
                            disabled={processing || isDirty}
                            title={isDirty ? 'Save the draft first' : undefined}
                            onClick={() => action(q.send)}
                            className={SECONDARY}
                        >
                            {quotation.status === 'pending_approval'
                                ? 'Check approval and send'
                                : 'Send to client'}
                        </button>
                    )}
                {quotation &&
                    ['sent', 'rejected', 'expired'].includes(
                        quotation.status,
                    ) && (
                        <button
                            type="button"
                            onClick={() => action(q.revise)}
                            className={SECONDARY}
                        >
                            Start a new version
                        </button>
                    )}
                <Link
                    href={adminRoutes.orderRequests.show.url(orderRequest.id)}
                    className={SECONDARY}
                >
                    Back to request
                </Link>
            </div>

            {quotation?.status === 'sent' && (
                <div className={`${CARD} space-y-3`}>
                    <h2 className="text-lg font-bold text-white">
                        Correct the wording
                    </h2>
                    <p className="text-xs text-zinc-500">
                        Terms and notes can be fixed without a new version. Any
                        price change needs a new version the client approves
                        again.
                    </p>
                    <textarea
                        rows={3}
                        aria-label="Terms"
                        value={wording.data.terms}
                        onChange={(e) =>
                            wording.setData('terms', e.target.value)
                        }
                        className={INPUT}
                    />
                    <textarea
                        rows={2}
                        aria-label="Notes"
                        value={wording.data.notes}
                        onChange={(e) =>
                            wording.setData('notes', e.target.value)
                        }
                        className={INPUT}
                    />
                    <button
                        type="button"
                        className={SECONDARY}
                        onClick={() =>
                            wording.put(
                                q.wording.url(
                                    args as {
                                        order_request: string;
                                        quotation: string;
                                    },
                                ),
                                { preserveScroll: true },
                            )
                        }
                    >
                        Save wording
                    </button>
                </div>
            )}

            {versions.length > 0 && (
                <div className={CARD}>
                    <h2 className="mb-2 text-lg font-bold text-white">
                        Versions
                    </h2>
                    <ul className="space-y-1 text-sm text-zinc-300">
                        {versions.map((v) => (
                            <li key={v.version}>
                                Version {v.version} · {v.total} {v.currency} ·{' '}
                                {v.sent_at
                                    ? `sent ${new Date(v.sent_at).toLocaleString()}`
                                    : 'not sent'}
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </form>
    );
}

QuotationEdit.layout = (page: ReactNode) => (
    <AdminLayout title="Quotation">{page}</AdminLayout>
);
