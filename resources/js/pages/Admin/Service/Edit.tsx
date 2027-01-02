import type { SubCategoryOption } from '@/components/Admin/ServiceOfferFields';
import type { FormEventHandler, ReactNode } from 'react';
import { Link, router, useForm, usePage } from '@inertiajs/react';
import {
    ArrowDown,
    ArrowUp,
    Loader2,
    Rocket,
    Save,
    Trash2,
    X,
} from 'lucide-react';
import { useState } from 'react';
import { QUIET_SMALL } from '@/cms-glass/buttons';
import GlassSelect from '@/cms-glass/GlassSelect';
import { AddAction } from '@/components/Admin/RowActions';
import ServiceOfferFields, {
    featuresFrom,
} from '@/components/Admin/ServiceOfferFields';
import PreviewUpload from '@/components/Catalogue/PreviewUpload';
import AdminLayout from '@/components/Layout/AdminLayout';
import adminRoutes from '@/routes/admin';

const INPUT =
    'block w-full rounded-lg border border-white/8 bg-white/4 px-3 py-2 text-sm text-white placeholder-white/20 transition-all outline-none focus:border-violet-500/50 focus:bg-violet-500/5';
const LABEL =
    'mb-1 block font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/70 uppercase';
const CARD = 'rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-6';

interface Option {
    value: string;
    label: string;
    preview_url: string;
}

interface Question {
    key: string;
    label: string;
    type: string;
    required: boolean;
    help_text: string;
    options: Option[];
    config: { min: string; max: string; max_length: string; multiple: boolean };
    show_if_field: string;
    show_if_equals: string;
}

interface ServerQuestion {
    key: string;
    label: string;
    type: string;
    required: boolean;
    help_text: string | null;
    options: { value: string; label: string; preview_url?: string | null }[];
    config: Record<string, string | number | boolean | null>;
    show_if_field: string | null;
    show_if_equals: string | null;
}

interface Props {
    categories: { id: number; label: string }[];
    subCategories: SubCategoryOption[];
    service: {
        version?: number;
        id: string;
        category_id: number;
        sub_category_id: number | null;
        is_custom: boolean;
        price: string | null;
        delivery: string | null;
        features: string[];
        name: string;
        slug: string;
        description: string | null;
        sort_order: number;
        is_active: boolean;
    };
    fields: ServerQuestion[];
    versions: {
        version: number;
        published_at: string;
        published_by: string | null;
        questions: number;
    }[];
    fieldTypes: string[];
}

const TYPE_LABELS: Record<string, string> = {
    text: 'Typing (text)',
    number: 'Number',
    choice: 'Choosing',
    file: 'File upload',
    date: 'Date',
};

function toQuestion(field: ServerQuestion): Question {
    return {
        key: field.key,
        label: field.label,
        type: field.type,
        required: field.required,
        help_text: field.help_text ?? '',
        options: field.options.map((option) => ({
            value: option.value,
            label: option.label,
            preview_url: option.preview_url ?? '',
        })),
        config: {
            min: String(field.config.min ?? ''),
            max: String(field.config.max ?? ''),
            max_length: String(field.config.max_length ?? ''),
            multiple: Boolean(field.config.multiple),
        },
        show_if_field: field.show_if_field ?? '',
        show_if_equals: field.show_if_equals ?? '',
    };
}

function slugKey(label: string): string {
    const key = label
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '');

    return /^[a-z]/.test(key) ? key : `q_${key}`;
}

type Estimates = Record<
    'price_from' | 'price_to' | 'days_from' | 'days_to',
    number | null
>;

/**
 * Errors of an action that is not part of the main form (Save estimates, Publish form). They come back with the page,
 * not with the form, so they are shown here, next to the button that was pressed.
 */
function PageErrors({ keys }: { keys: string[] }) {
    const errors = (usePage().props.errors ?? {}) as Record<
        string,
        string | undefined
    >;
    const shown = keys.map((key) => errors[key]).filter(Boolean) as string[];

    if (shown.length === 0) {
        return null;
    }

    return (
        <div
            role="alert"
            className="w-full rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300"
        >
            {shown.map((message) => (
                <p key={message}>{message}</p>
            ))}
        </div>
    );
}

function EstimateCard({
    serviceId,
    values,
}: {
    serviceId: string;
    values: Partial<Estimates>;
}) {
    const [data, setData] = useState({
        price_from: String(values.price_from ?? ''),
        price_to: String(values.price_to ?? ''),
        days_from: String(values.days_from ?? ''),
        days_to: String(values.days_to ?? ''),
    });
    const labels = {
        price_from: 'Price from (BDT)',
        price_to: 'Price to (BDT)',
        days_from: 'Days from',
        days_to: 'Days to',
    };

    return (
        <div className="mx-auto mt-6 flex max-w-4xl flex-wrap items-end gap-3 rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-6 text-sm text-zinc-300">
            <h2 className="w-full text-lg font-bold text-white">
                Estimates shown to signed-in clients
            </h2>
            {(Object.keys(labels) as (keyof typeof labels)[]).map((key) => (
                <label key={key}>
                    {labels[key]}
                    <input
                        type="number"
                        min={0}
                        value={data[key]}
                        onChange={(e) =>
                            setData({ ...data, [key]: e.target.value })
                        }
                        className="mt-1 block w-32 rounded-lg border border-white/8 bg-white/4 px-3 py-1.5 text-white"
                    />
                </label>
            ))}
            <button
                type="button"
                className="rounded-lg border border-white/10 px-3 py-1.5"
                onClick={() =>
                    router.put(
                        `/admin/services/${serviceId}/estimates`,
                        Object.fromEntries(
                            Object.entries(data).map(([k, v]) => [
                                k,
                                v === '' ? null : Number(v),
                            ]),
                        ),
                        { preserveScroll: true },
                    )
                }
            >
                Save estimates
            </button>
            <PageErrors
                keys={['price_from', 'price_to', 'days_from', 'days_to']}
            />
        </div>
    );
}

export default function ServiceEdit({
    categories,
    subCategories,
    service,
    fields,
    versions,
    fieldTypes,
}: Props) {
    const { data, setData, put, processing, errors, isDirty, transform } =
        useForm({
            category_id: service.category_id,
            sub_category_id: service.sub_category_id,
            is_custom: service.is_custom,
            price: service.price ?? '',
            delivery: service.delivery ?? '',
            features_text: service.features.join('\n'),
            name: service.name,
            slug: service.slug,
            description: service.description ?? '',
            sort_order: service.sort_order,
            is_active: service.is_active,
            fields: fields.map(toQuestion),
        });

    transform(({ features_text, ...rest }) => ({
        ...rest,
        features: featuresFrom(features_text),
        // the page stays open after a save, so always the latest version (a save by someone else is refused)
        _version: service.version ?? '',
    }));

    const errorMap = errors as Record<string, string | undefined>;
    const messages = Object.values(errorMap).filter(Boolean) as string[];

    const update = (index: number, patch: Partial<Question>) =>
        setData(
            'fields',
            data.fields.map((q, i) => (i === index ? { ...q, ...patch } : q)),
        );

    const addQuestion = () =>
        setData('fields', [
            ...data.fields,
            {
                key: `question_${data.fields.length + 1}`,
                label: '',
                type: 'text',
                required: false,
                help_text: '',
                options: [],
                config: { min: '', max: '', max_length: '', multiple: false },
                show_if_field: '',
                show_if_equals: '',
            },
        ]);

    const move = (index: number, by: number) => {
        const next = [...data.fields];
        const target = index + by;

        if (target < 0 || target >= next.length) {
            return;
        }

        [next[index], next[target]] = [next[target], next[index]];
        setData('fields', next);
    };

    const remove = (index: number) =>
        setData(
            'fields',
            data.fields.filter((_, i) => i !== index),
        );

    const save: FormEventHandler = (e) => {
        e.preventDefault();
        put(adminRoutes.services.update.url(service.id), {
            preserveScroll: true,
        });
    };

    const publish = () =>
        router.post(
            adminRoutes.services.publish.url(service.id),
            {},
            { preserveScroll: true },
        );

    return (
        <>
            <form onSubmit={save} className="mx-auto max-w-4xl space-y-6">
                <h1 className="text-2xl font-bold text-white">Edit Service</h1>

                {messages.length > 0 && (
                    <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
                        {messages.map((message) => (
                            <p key={message}>{message}</p>
                        ))}
                    </div>
                )}

                <div className={`${CARD} grid gap-5 sm:grid-cols-2`}>
                    <div>
                        <label
                            htmlFor="service-edit-category"
                            className={LABEL}
                        >
                            Category
                        </label>
                        <GlassSelect
                            id="service-edit-category"
                            aria-label="Category"
                            value={data.category_id}
                            onChange={(e) => {
                                const id = Number(e.target.value);
                                setData({
                                    ...data,
                                    category_id: id,
                                    sub_category_id:
                                        subCategories.find(
                                            (sub) => sub.category_id === id,
                                        )?.id ?? null,
                                });
                            }}
                            className={INPUT}
                        >
                            {categories.map((category) => (
                                <option key={category.id} value={category.id}>
                                    {category.label}
                                </option>
                            ))}
                        </GlassSelect>
                    </div>
                    <div className="grid gap-6 sm:col-span-2">
                        <ServiceOfferFields
                            subCategories={subCategories}
                            data={data}
                            setData={(key, value) =>
                                setData(key, value as never)
                            }
                            errors={errorMap}
                        />
                    </div>
                    <div>
                        <label
                            htmlFor="service-edit-service-name"
                            className={LABEL}
                        >
                            Service name
                        </label>
                        <input
                            id="service-edit-service-name"
                            aria-label="Service name"
                            type="text"
                            value={data.name}
                            onChange={(e) => setData('name', e.target.value)}
                            className={INPUT}
                        />
                    </div>
                    <div>
                        <label
                            htmlFor="service-edit-web-address-name"
                            className={LABEL}
                        >
                            Web address name
                        </label>
                        <input
                            id="service-edit-web-address-name"
                            aria-label="Web address name"
                            type="text"
                            value={data.slug}
                            onChange={(e) => setData('slug', e.target.value)}
                            className={INPUT}
                        />
                    </div>
                    <div>
                        <label
                            htmlFor="service-edit-sort-order"
                            className={LABEL}
                        >
                            Sort order
                        </label>
                        <input
                            id="service-edit-sort-order"
                            aria-label="Sort order"
                            type="number"
                            min={0}
                            value={data.sort_order}
                            onChange={(e) =>
                                setData('sort_order', Number(e.target.value))
                            }
                            className={INPUT}
                        />
                    </div>
                    <div className="sm:col-span-2">
                        <label
                            htmlFor="service-edit-description"
                            className={LABEL}
                        >
                            Description
                        </label>
                        <textarea
                            id="service-edit-description"
                            aria-label="Description"
                            value={data.description}
                            onChange={(e) =>
                                setData('description', e.target.value)
                            }
                            rows={3}
                            className={INPUT}
                        />
                    </div>
                    <label className="flex items-center gap-3 text-sm text-zinc-300">
                        <input
                            type="checkbox"
                            checked={data.is_active}
                            onChange={(e) =>
                                setData('is_active', e.target.checked)
                            }
                            className="h-4 w-4 accent-violet-500"
                        />
                        Active (clients can order it)
                    </label>
                </div>

                <div className="space-y-4">
                    <div className="flex items-center justify-between">
                        <h2 className="text-lg font-bold text-white">
                            Order form questions
                        </h2>
                        <AddAction label="Add question" onClick={addQuestion} />
                    </div>

                    {data.fields.length === 0 && (
                        <p className="text-sm text-zinc-500">
                            No questions yet. Clients will not be asked anything
                            until you add and publish some.
                        </p>
                    )}

                    {data.fields.map((question, index) => {
                        const earlier = data.fields.slice(0, index);
                        const parent = earlier.find(
                            (q) => q.key === question.show_if_field,
                        );

                        return (
                            <div key={index} className={`${CARD} space-y-4`}>
                                <div className="flex items-center justify-between gap-3">
                                    <span className="font-mono text-xs text-violet-300">
                                        Question {index + 1}
                                    </span>
                                    <span className="flex gap-1">
                                        <button
                                            type="button"
                                            onClick={() => move(index, -1)}
                                            aria-label="Move up"
                                            className="rounded p-1.5 text-zinc-400 hover:bg-white/5"
                                        >
                                            <ArrowUp className="h-4 w-4" />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => move(index, 1)}
                                            aria-label="Move down"
                                            className="rounded p-1.5 text-zinc-400 hover:bg-white/5"
                                        >
                                            <ArrowDown className="h-4 w-4" />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => remove(index)}
                                            aria-label="Remove question"
                                            className="rounded p-1.5 text-red-400 hover:bg-red-500/10"
                                        >
                                            <Trash2 className="h-4 w-4" />
                                        </button>
                                    </span>
                                </div>

                                <div className="grid gap-4 sm:grid-cols-2">
                                    <div>
                                        <label className={LABEL}>
                                            Question
                                        </label>
                                        <input
                                            aria-label="Question"
                                            type="text"
                                            value={question.label}
                                            onChange={(e) =>
                                                update(index, {
                                                    label: e.target.value,
                                                    key: /^question_\d+$/.test(
                                                        question.key,
                                                    )
                                                        ? slugKey(
                                                              e.target.value,
                                                          ) || question.key
                                                        : question.key,
                                                })
                                            }
                                            placeholder="e.g. Which platform is it for?"
                                            className={INPUT}
                                        />
                                    </div>
                                    <div>
                                        <label className={LABEL}>
                                            Answer type
                                        </label>
                                        <GlassSelect
                                            aria-label="Answer type"
                                            value={question.type}
                                            onChange={(e) =>
                                                update(index, {
                                                    type: e.target.value,
                                                })
                                            }
                                            className={INPUT}
                                        >
                                            {fieldTypes.map((type) => (
                                                <option key={type} value={type}>
                                                    {TYPE_LABELS[type] ?? type}
                                                </option>
                                            ))}
                                        </GlassSelect>
                                    </div>
                                    <div className="sm:col-span-2">
                                        <label className={LABEL}>
                                            Help text
                                        </label>
                                        <input
                                            aria-label="Help text"
                                            type="text"
                                            value={question.help_text}
                                            onChange={(e) =>
                                                update(index, {
                                                    help_text: e.target.value,
                                                })
                                            }
                                            className={INPUT}
                                        />
                                    </div>
                                </div>

                                <label className="flex items-center gap-3 text-sm text-zinc-300">
                                    <input
                                        type="checkbox"
                                        checked={question.required}
                                        onChange={(e) =>
                                            update(index, {
                                                required: e.target.checked,
                                            })
                                        }
                                        className="h-4 w-4 accent-violet-500"
                                    />
                                    Required
                                </label>

                                {question.type === 'number' && (
                                    <div className="grid gap-4 sm:grid-cols-2">
                                        {(['min', 'max'] as const).map(
                                            (bound) => (
                                                <div key={bound}>
                                                    <label className={LABEL}>
                                                        {bound === 'min'
                                                            ? 'Smallest allowed'
                                                            : 'Largest allowed'}
                                                    </label>
                                                    <input
                                                        aria-label={
                                                            bound === 'min'
                                                                ? 'Smallest allowed'
                                                                : 'Largest allowed'
                                                        }
                                                        type="number"
                                                        value={
                                                            question.config[
                                                                bound
                                                            ]
                                                        }
                                                        onChange={(e) =>
                                                            update(index, {
                                                                config: {
                                                                    ...question.config,
                                                                    [bound]:
                                                                        e.target
                                                                            .value,
                                                                },
                                                            })
                                                        }
                                                        className={INPUT}
                                                    />
                                                </div>
                                            ),
                                        )}
                                    </div>
                                )}

                                {question.type === 'text' && (
                                    <div>
                                        <label className={LABEL}>
                                            Longest answer (characters)
                                        </label>
                                        <input
                                            aria-label="Longest answer (characters)"
                                            type="number"
                                            min={1}
                                            value={question.config.max_length}
                                            onChange={(e) =>
                                                update(index, {
                                                    config: {
                                                        ...question.config,
                                                        max_length:
                                                            e.target.value,
                                                    },
                                                })
                                            }
                                            className={INPUT}
                                        />
                                    </div>
                                )}

                                {question.type === 'choice' && (
                                    <div className="space-y-3">
                                        <label className="flex items-center gap-3 text-sm text-zinc-300">
                                            <input
                                                type="checkbox"
                                                checked={
                                                    question.config.multiple
                                                }
                                                onChange={(e) =>
                                                    update(index, {
                                                        config: {
                                                            ...question.config,
                                                            multiple:
                                                                e.target
                                                                    .checked,
                                                        },
                                                    })
                                                }
                                                className="h-4 w-4 accent-violet-500"
                                            />
                                            Client can pick more than one
                                        </label>
                                        {question.options.map((option, o) => (
                                            <div
                                                key={o}
                                                className="grid gap-2 sm:grid-cols-[1fr_1fr_1.5fr_auto_auto]"
                                            >
                                                <input
                                                    aria-label="Option value"
                                                    type="text"
                                                    value={option.value}
                                                    onChange={(e) =>
                                                        update(index, {
                                                            options:
                                                                question.options.map(
                                                                    (x, i) =>
                                                                        i === o
                                                                            ? {
                                                                                  ...x,
                                                                                  value: e
                                                                                      .target
                                                                                      .value,
                                                                              }
                                                                            : x,
                                                                ),
                                                        })
                                                    }
                                                    placeholder="Value (e.g. instagram)"
                                                    className={INPUT}
                                                />
                                                <input
                                                    aria-label="Option label shown to the client"
                                                    type="text"
                                                    value={option.label}
                                                    onChange={(e) =>
                                                        update(index, {
                                                            options:
                                                                question.options.map(
                                                                    (x, i) =>
                                                                        i === o
                                                                            ? {
                                                                                  ...x,
                                                                                  label: e
                                                                                      .target
                                                                                      .value,
                                                                              }
                                                                            : x,
                                                                ),
                                                        })
                                                    }
                                                    placeholder="Shown to the client"
                                                    className={INPUT}
                                                />
                                                <input
                                                    aria-label="Preview link (optional)"
                                                    type="url"
                                                    value={option.preview_url}
                                                    onChange={(e) =>
                                                        update(index, {
                                                            options:
                                                                question.options.map(
                                                                    (x, i) =>
                                                                        i === o
                                                                            ? {
                                                                                  ...x,
                                                                                  preview_url:
                                                                                      e
                                                                                          .target
                                                                                          .value,
                                                                              }
                                                                            : x,
                                                                ),
                                                        })
                                                    }
                                                    placeholder="Preview link (optional)"
                                                    className={INPUT}
                                                />
                                                <PreviewUpload
                                                    onDone={(url) =>
                                                        update(index, {
                                                            options:
                                                                question.options.map(
                                                                    (x, i) =>
                                                                        i === o
                                                                            ? {
                                                                                  ...x,
                                                                                  preview_url:
                                                                                      url,
                                                                              }
                                                                            : x,
                                                                ),
                                                        })
                                                    }
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        update(index, {
                                                            options:
                                                                question.options.filter(
                                                                    (_, i) =>
                                                                        i !== o,
                                                                ),
                                                        })
                                                    }
                                                    aria-label="Remove option"
                                                    className="rounded p-2 text-red-400 hover:bg-red-500/10"
                                                >
                                                    <X className="h-4 w-4" />
                                                </button>
                                            </div>
                                        ))}
                                        <button
                                            type="button"
                                            onClick={() =>
                                                update(index, {
                                                    options: [
                                                        ...question.options,
                                                        {
                                                            value: '',
                                                            label: '',
                                                            preview_url: '',
                                                        },
                                                    ],
                                                })
                                            }
                                            className={QUIET_SMALL}
                                        >
                                            + Add option
                                        </button>
                                    </div>
                                )}

                                {index > 0 && (
                                    <div className="grid gap-4 border-t border-white/5 pt-4 sm:grid-cols-2">
                                        <div>
                                            <label className={LABEL}>
                                                Show this question only if…
                                            </label>
                                            <GlassSelect
                                                aria-label="Show this question only if…"
                                                value={question.show_if_field}
                                                onChange={(e) =>
                                                    update(index, {
                                                        show_if_field:
                                                            e.target.value,
                                                        show_if_equals: '',
                                                    })
                                                }
                                                className={INPUT}
                                            >
                                                <option value="">
                                                    Always show it
                                                </option>
                                                {earlier.map((q) => (
                                                    <option
                                                        key={q.key}
                                                        value={q.key}
                                                    >
                                                        {q.label || q.key}
                                                    </option>
                                                ))}
                                            </GlassSelect>
                                        </div>
                                        {question.show_if_field && (
                                            <div>
                                                <label className={LABEL}>
                                                    …is answered
                                                </label>
                                                {parent?.type === 'choice' ? (
                                                    <GlassSelect
                                                        aria-label="Answer that shows this question"
                                                        value={
                                                            question.show_if_equals
                                                        }
                                                        onChange={(e) =>
                                                            update(index, {
                                                                show_if_equals:
                                                                    e.target
                                                                        .value,
                                                            })
                                                        }
                                                        className={INPUT}
                                                    >
                                                        <option value="">
                                                            Pick an answer
                                                        </option>
                                                        {parent.options.map(
                                                            (o) => (
                                                                <option
                                                                    key={
                                                                        o.value
                                                                    }
                                                                    value={
                                                                        o.value
                                                                    }
                                                                >
                                                                    {o.label ||
                                                                        o.value}
                                                                </option>
                                                            ),
                                                        )}
                                                    </GlassSelect>
                                                ) : (
                                                    <input
                                                        aria-label="Answer that shows this question"
                                                        type="text"
                                                        value={
                                                            question.show_if_equals
                                                        }
                                                        onChange={(e) =>
                                                            update(index, {
                                                                show_if_equals:
                                                                    e.target
                                                                        .value,
                                                            })
                                                        }
                                                        className={INPUT}
                                                    />
                                                )}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>

                <div className="flex flex-wrap items-center gap-3">
                    <button
                        type="submit"
                        disabled={processing}
                        className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-violet-400/30 bg-gradient-to-br from-violet-600 via-violet-500 to-cyan-500 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
                    >
                        {processing ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                            <Save className="h-4 w-4" />
                        )}
                        Save draft
                    </button>
                    <button
                        type="button"
                        onClick={publish}
                        disabled={processing || isDirty}
                        title={
                            isDirty
                                ? 'Save the draft first'
                                : 'Make the current questions the live form'
                        }
                        className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-emerald-400/30 bg-emerald-500/10 py-2.5 text-sm font-semibold text-emerald-300 disabled:opacity-40"
                    >
                        <Rocket className="h-4 w-4" /> Publish form
                    </button>
                    <Link
                        href={adminRoutes.services.index.url()}
                        className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-white/10 bg-white/[0.04] py-2.5 text-sm text-zinc-300"
                    >
                        <X className="h-4 w-4" /> Back
                    </Link>
                </div>
                <PageErrors keys={['publish']} />

                <div className={CARD}>
                    <h2 className="mb-3 text-lg font-bold text-white">
                        Published versions
                    </h2>
                    {versions.length === 0 ? (
                        <p className="text-sm text-zinc-500">
                            Nothing published yet.
                        </p>
                    ) : (
                        <ul className="space-y-1 text-sm text-zinc-300">
                            {versions.map((version) => (
                                <li key={version.version}>
                                    Version {version.version} ·{' '}
                                    {version.questions} questions ·{' '}
                                    {new Date(
                                        version.published_at,
                                    ).toLocaleString()}
                                    {version.published_by
                                        ? ` · ${version.published_by}`
                                        : ''}
                                </li>
                            ))}
                        </ul>
                    )}
                    <p className="mt-3 text-xs text-zinc-500">
                        Orders already sent keep the version they were sent
                        with.
                    </p>
                </div>
            </form>
            <EstimateCard
                serviceId={String(service.id)}
                values={service as typeof service & Partial<Estimates>}
            />
        </>
    );
}

ServiceEdit.layout = (page: ReactNode) => (
    <AdminLayout title="Edit Service">{page}</AdminLayout>
);
