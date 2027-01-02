import type { Currency } from '@/lib/currency';
import { Head, Link, router } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import { QUIET, QUIET_SMALL } from '@/cms-glass/buttons';
import { clientLayout } from '@/cms-glass/ClientGlass';
import GlassDate from '@/cms-glass/GlassDate';
import GlassSelect from '@/cms-glass/GlassSelect';
import OptionPreviews from '@/components/Catalogue/OptionPreviews';
import { api } from '@/lib/apiFetch';
import { formatPrice, useCurrency } from '@/lib/currency';
import { shortDate } from '@/lib/money';
import orderDrafts from '@/routes/order-drafts';

interface Option {
    value: string;
    label: string;
    preview_url?: string | null;
}

interface Field {
    key: string;
    label: string;
    type: 'text' | 'number' | 'choice' | 'file' | 'date';
    required: boolean;
    help_text: string | null;
    options: Option[];
    config: {
        min?: number;
        max?: number;
        max_length?: number;
        multiple?: boolean;
    };
    show_if: { field: string; equals: string } | null;
}

type Answers = Record<string, string | string[]>;

interface Props {
    /** Taka for one US dollar, for the BDT | USD switch on the estimate; null when it cannot be had. */
    usdRate?: number | null;
    estimate?: {
        price_from: number | null;
        price_to: number | null;
        days_from: number | null;
        days_to: number | null;
    };
    draft: {
        id: string;
        service: string;
        answers: Answers;
        last_saved_at: string;
        expires_at: string;
    };
    form: { fields: Field[] };
    droppedAnswers: string[];
    parentId?: string | null;
    multi?: boolean;
    companions?: { id: string; service: string }[];
    otherServices?: { id: string; name: string }[];
}

const INPUT =
    'w-full rounded-xl border border-theme bg-theme-surface px-4 py-3 text-sm text-theme';

function asString(value: string | string[] | undefined): string | null {
    return typeof value === 'string' ? value : null;
}

/** The same "show only if" rule the server applies. */
function visibleFields(fields: Field[], answers: Answers): Field[] {
    const shown: Field[] = [];

    for (const field of fields) {
        if (
            field.show_if === null ||
            (shown.some((f) => f.key === field.show_if?.field) &&
                asString(answers[field.show_if.field]) === field.show_if.equals)
        ) {
            shown.push(field);
        }
    }

    return shown;
}

export default function OrderDraftShow({
    usdRate = null,
    estimate,
    draft,
    form,
    droppedAnswers,
    parentId = null,
    multi = false,
    companions = [],
    otherServices = [],
}: Props) {
    const [currency, setCurrency] = useCurrency(usdRate);
    const [more, setMore] = useState(otherServices[0]?.id ?? '');
    const [answers, setAnswers] = useState<Answers>({ ...draft.answers });
    const [status, setStatus] = useState<'saved' | 'saving' | 'error'>('saved');
    const [errors, setErrors] = useState<Record<string, string>>({});
    const first = useRef(true);
    const [quick, setQuick] = useState(false);
    const [sending, setSending] = useState(false);
    const [submitErrors, setSubmitErrors] = useState<string[]>([]);

    const sendRequest = () =>
        router.post(
            orderDrafts.submit.url(draft.id),
            { quick_response: quick },
            {
                onStart: () => setSending(true),
                onFinish: () => setSending(false),
                onError: (errs) => setSubmitErrors(Object.values(errs)),
            },
        );

    // Save a moment after the last change, without a button (autosave).
    useEffect(() => {
        if (first.current) {
            first.current = false;

            return;
        }

        const timer = setTimeout(async () => {
            try {
                await api.put(orderDrafts.update.url(draft.id), { answers });
                setErrors({});
                setStatus('saved');
            } catch (e) {
                const data = (
                    e as { responseData?: { errors?: Record<string, string> } }
                ).responseData;

                setErrors(data?.errors ?? {});
                setStatus('error');
            }
        }, 800);

        return () => clearTimeout(timer);
    }, [answers, draft.id]);

    const set = (key: string, value: string | string[]) => {
        setStatus('saving');
        setAnswers((current) => ({ ...current, [key]: value }));
    };

    // A file question: the file is sent at once and its stored reference becomes the answer.
    const [uploading, setUploading] = useState<string | null>(null);
    const fileName = (value: string | string[] | undefined): string | null =>
        typeof value === 'string' && value !== ''
            ? value
                  .split('/')
                  .pop()!
                  .replace(/^[A-Za-z0-9]{10}-/, '')
            : null;
    const upload = async (key: string, file: File) => {
        const body = new FormData();

        body.append('field', key);
        body.append('file', file);
        setUploading(key);

        try {
            const { data } = await api.post<{ path: string }>(
                orderDrafts.files.url(draft.id),
                body,
            );

            setAnswers((current) => ({ ...current, [key]: data.path }));
            setErrors((current) => {
                const next = { ...current };

                delete next[key];

                return next;
            });
        } catch (e) {
            const data = (e as { responseData?: { message?: string } })
                .responseData;

            setErrors((current) => ({
                ...current,
                [key]:
                    data?.message ?? 'The file could not be sent. Try again.',
            }));
        } finally {
            setUploading(null);
        }
    };

    const fields = visibleFields(form.fields, answers);

    return (
        <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6 md:py-8 lg:px-8">
            <Head title={`Order: ${draft.service}`} />
            <h1 className="text-3xl font-black text-foreground">
                {draft.service}
            </h1>
            <p
                role="status"
                className={`mt-1 mb-6 min-h-4 text-xs font-bold ${status === 'error' ? 'text-red-500' : 'text-theme-muted'}`}
            >
                {status === 'saving' && 'Saving…'}
                {status === 'saved' && 'All changes saved'}
                {status === 'error' && 'Not saved — fix the highlighted answer'}
            </p>
            {estimate &&
                (estimate.price_from !== null ||
                    estimate.days_from !== null) && (
                    <p className="mb-6 rounded-xl border border-theme p-3 text-sm text-theme">
                        Estimate only:
                        {estimate.price_from !== null &&
                            ` ${formatPrice(estimate.price_from, currency, usdRate)}${estimate.price_to ? ` to ${formatPrice(estimate.price_to, currency, usdRate)}` : ''}`}
                        {estimate.days_from !== null &&
                            `, ${estimate.days_from}${estimate.days_to ? ` to ${estimate.days_to}` : ''} days`}
                        . Your quotation gives the real figures.
                        {estimate.price_from !== null && usdRate !== null && (
                            <span
                                role="group"
                                aria-label="Show the estimate in"
                                className="ml-3 inline-flex gap-1 align-middle"
                            >
                                {(['BDT', 'USD'] as Currency[]).map((code) => (
                                    <button
                                        key={code}
                                        type="button"
                                        className={QUIET_SMALL}
                                        aria-pressed={currency === code}
                                        data-chosen={
                                            currency === code || undefined
                                        }
                                        onClick={() => setCurrency(code)}
                                    >
                                        {code}
                                    </button>
                                ))}
                            </span>
                        )}
                    </p>
                )}

            {droppedAnswers.length > 0 && (
                <p className="mb-6 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-500">
                    This form was updated. Please fill in these questions again:{' '}
                    {droppedAnswers
                        .map(
                            (key) =>
                                form.fields.find((f) => f.key === key)?.label ??
                                key,
                        )
                        .join(', ')}
                    .
                </p>
            )}

            <div className="space-y-6">
                {fields.map((field) => {
                    const value = answers[field.key];
                    const id = `q_${field.key}`;

                    return (
                        <div key={field.key}>
                            <label
                                htmlFor={id}
                                className="mb-1 block text-sm font-bold text-theme"
                            >
                                {field.label}
                                {field.required && (
                                    <span className="text-red-500"> *</span>
                                )}
                            </label>
                            {field.help_text && (
                                <p className="mb-2 text-xs text-theme-muted">
                                    {field.help_text}
                                </p>
                            )}

                            {field.type === 'text' && (
                                <textarea
                                    id={id}
                                    rows={3}
                                    maxLength={field.config.max_length}
                                    value={asString(value) ?? ''}
                                    onChange={(e) =>
                                        set(field.key, e.target.value)
                                    }
                                    className={INPUT}
                                />
                            )}

                            {field.type === 'number' && (
                                <input
                                    id={id}
                                    type="number"
                                    min={field.config.min}
                                    max={field.config.max}
                                    value={asString(value) ?? ''}
                                    onChange={(e) =>
                                        set(field.key, e.target.value)
                                    }
                                    className={INPUT}
                                />
                            )}

                            {field.type === 'date' && (
                                <GlassDate
                                    id={id}
                                    type="date"
                                    value={asString(value) ?? ''}
                                    onChange={(e) =>
                                        set(field.key, e.target.value)
                                    }
                                    className={INPUT}
                                />
                            )}

                            {field.type === 'choice' &&
                                !field.config.multiple && (
                                    <GlassSelect
                                        id={id}
                                        value={asString(value) ?? ''}
                                        onChange={(e) =>
                                            set(field.key, e.target.value)
                                        }
                                        className={INPUT}
                                    >
                                        <option value="">Choose…</option>
                                        {field.options.map((option) => (
                                            <option
                                                key={option.value}
                                                value={option.value}
                                            >
                                                {option.label}
                                            </option>
                                        ))}
                                    </GlassSelect>
                                )}

                            {field.type === 'choice' &&
                                field.config.multiple && (
                                    <div className="space-y-2" id={id}>
                                        {field.options.map((option) => {
                                            const picked = Array.isArray(value)
                                                ? value
                                                : [];

                                            return (
                                                <label
                                                    key={option.value}
                                                    className="flex items-center gap-3 text-sm text-theme"
                                                >
                                                    <input
                                                        type="checkbox"
                                                        checked={picked.includes(
                                                            option.value,
                                                        )}
                                                        onChange={(e) =>
                                                            set(
                                                                field.key,
                                                                e.target.checked
                                                                    ? [
                                                                          ...picked,
                                                                          option.value,
                                                                      ]
                                                                    : picked.filter(
                                                                          (v) =>
                                                                              v !==
                                                                              option.value,
                                                                      ),
                                                            )
                                                        }
                                                    />
                                                    {option.label}
                                                </label>
                                            );
                                        })}
                                    </div>
                                )}

                            {field.type === 'choice' && (
                                <OptionPreviews options={field.options} />
                            )}

                            {field.type === 'file' && (
                                <div className="space-y-2">
                                    <input
                                        type="file"
                                        disabled={uploading === field.key}
                                        onChange={(e) => {
                                            const file = e.target.files?.[0];

                                            if (file) {
                                                void upload(field.key, file);
                                            }

                                            e.target.value = '';
                                        }}
                                        className="block w-full text-sm"
                                    />
                                    <p className="text-xs text-theme-muted">
                                        {uploading === field.key
                                            ? 'Sending the file…'
                                            : fileName(answers[field.key])
                                              ? `Attached: ${fileName(answers[field.key])} (choose another file to replace it)`
                                              : 'Documents, pictures or a zip file, up to 20 MB.'}
                                    </p>
                                </div>
                            )}

                            {errors[field.key] && (
                                <p className="mt-1 text-xs text-red-500">
                                    {errors[field.key]}
                                </p>
                            )}
                        </div>
                    );
                })}
            </div>

            {parentId !== null && (
                <div className="mt-10 border-t border-theme pt-6">
                    <p className="mb-3 text-sm text-theme-muted">
                        This is one service of a larger order. Finish it, then
                        go back to the main order to send everything together.
                    </p>
                    <Link
                        href={orderDrafts.show.url(parentId)}
                        className="rounded-xl bg-foreground px-6 py-3 text-xs font-black tracking-widest text-background uppercase"
                    >
                        Back to the main order
                    </Link>
                </div>
            )}

            {multi && (
                <div className="mt-10 space-y-3 border-t border-theme pt-6">
                    <h2 className="text-sm font-bold text-theme">
                        Other services in this order
                    </h2>
                    {companions.length > 0 && (
                        <ul className="space-y-1 text-sm text-theme">
                            {companions.map((c) => (
                                <li key={c.id}>
                                    <Link
                                        href={orderDrafts.show.url(c.id)}
                                        className="underline"
                                    >
                                        {c.service}
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    )}
                    {otherServices.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2">
                            <GlassSelect
                                aria-label="Another service"
                                value={more}
                                onChange={(e) => setMore(e.target.value)}
                                className="rounded-xl border border-theme bg-theme-surface px-4 py-2 text-sm text-theme"
                            >
                                {otherServices.map((o) => (
                                    <option key={o.id} value={o.id}>
                                        {o.name}
                                    </option>
                                ))}
                            </GlassSelect>
                            <button
                                type="button"
                                className="rounded-xl border border-theme px-4 py-2 text-sm"
                                onClick={() =>
                                    router.post(orderDrafts.store.url(), {
                                        service_id: more,
                                        parent_draft_id: draft.id,
                                    })
                                }
                            >
                                + Add this service
                            </button>
                        </div>
                    )}
                </div>
            )}

            {parentId === null && (
                <div className="mt-10 space-y-3 border-t border-theme pt-6">
                    <label className="flex items-center gap-3 text-sm text-theme">
                        <input
                            type="checkbox"
                            checked={quick}
                            onChange={(e) => setQuick(e.target.checked)}
                        />
                        I need this urgently (quick response)
                    </label>
                    <button
                        type="button"
                        disabled={status === 'saving' || sending}
                        onClick={sendRequest}
                        className="rounded-xl bg-foreground px-6 py-3 text-xs font-black tracking-widest text-background uppercase disabled:opacity-50"
                    >
                        {sending ? 'Sending…' : 'Send my request'}
                    </button>
                    {submitErrors.length > 0 && (
                        <ul className="text-sm text-red-500">
                            {submitErrors.map((message) => (
                                <li key={message}>{message}</li>
                            ))}
                        </ul>
                    )}
                </div>
            )}

            <p className="mt-10 text-xs text-theme-muted">
                This draft is kept until {shortDate(draft.expires_at)}. Any
                change you make keeps it longer.
            </p>
            <Link href={orderDrafts.index.url()} className={`${QUIET} mt-4`}>
                ← Back to my orders
            </Link>
        </div>
    );
}

OrderDraftShow.layout = clientLayout;
