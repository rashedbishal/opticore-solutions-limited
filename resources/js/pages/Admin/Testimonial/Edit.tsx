import type { FormEventHandler, ReactNode } from 'react';
import { useForm } from '@inertiajs/react';

import { useState } from 'react';
import GlassSelect from '@/cms-glass/GlassSelect';
import { CmsErrorDialog } from '@/components/Admin/CmsErrorDialog';
import { CancelAction, SaveAction } from '@/components/Admin/RowActions';
import AdminLayout from '@/components/Layout/AdminLayout';
import adminRoutes from '@/routes/admin';

interface TestimonialData {
    id: number;
    name: string;
    company: string;
    role: string;
    rating: number;
    comment: string;
    sort_order: number;
    is_active: boolean;
    image_url: string | null;
}

interface Props {
    testimonial: TestimonialData;
}

const INPUT =
    'block w-full rounded-lg border border-white/8 bg-white/4 px-4 py-2.5 text-sm text-white placeholder-white/20 transition-all outline-none focus:border-violet-500/50 focus:bg-violet-500/5';
const LABEL =
    'mb-1.5 block font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/70 uppercase';

export function TestimonialForm({
    testimonial,
    onDone,
}: Partial<Props> & { onDone?: () => void }) {
    const isEditing = Boolean(testimonial);
    const [errorMessages, setErrorMessages] = useState<string[]>([]);
    const { data, setData, post, processing } = useForm({
        ...(isEditing ? { _method: 'PUT' } : {}),
        name: testimonial?.name ?? '',
        company: testimonial?.company ?? '',
        role: testimonial?.role ?? '',
        rating: testimonial?.rating ?? 5,
        comment: testimonial?.comment ?? '',
        sort_order: testimonial?.sort_order ?? 0,
        is_active: testimonial?.is_active ?? true,
        image: null as File | null,
    });

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        post(
            isEditing
                ? adminRoutes.testimonials.update.url(testimonial!.id)
                : adminRoutes.testimonials.store.url(),
            {
                forceFormData: true,
                preserveScroll: true,
                onSuccess: () => onDone?.(),
                onError: (errs) =>
                    setErrorMessages(
                        Object.values(errs).filter(Boolean) as string[],
                    ),
            },
        );
    };

    return (
        <>
            <CmsErrorDialog
                messages={errorMessages}
                onClose={() => setErrorMessages([])}
            />
            <form
                onSubmit={submit}
                className={onDone ? 'space-y-6' : 'mx-auto max-w-3xl space-y-6'}
            >
                {!onDone && (
                    <h1 className="text-2xl font-bold text-white">
                        {testimonial ? 'Edit Testimonial' : 'Add Testimonial'}
                    </h1>
                )}

                <div
                    className={
                        onDone
                            ? ''
                            : 'relative overflow-hidden rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-8 backdrop-blur-sm'
                    }
                >
                    <div className="grid gap-6 sm:grid-cols-2">
                        <div>
                            <label className={LABEL}>Name</label>
                            <input
                                aria-label="Name"
                                placeholder="e.g. Alex Rivera"
                                type="text"
                                value={data.name}
                                onChange={(e) =>
                                    setData('name', e.target.value)
                                }
                                className={INPUT}
                            />
                        </div>
                        <div>
                            <label className={LABEL}>Company</label>
                            <input
                                aria-label="Company"
                                placeholder="e.g. TechFlow"
                                type="text"
                                value={data.company}
                                onChange={(e) =>
                                    setData('company', e.target.value)
                                }
                                className={INPUT}
                            />
                        </div>
                        <div>
                            <label className={LABEL}>Role / Title</label>
                            <input
                                aria-label="Role / Title"
                                type="text"
                                value={data.role}
                                onChange={(e) =>
                                    setData('role', e.target.value)
                                }
                                className={INPUT}
                            />
                        </div>
                        <div>
                            <label className={LABEL}>Rating (1–5)</label>
                            <GlassSelect
                                aria-label="Rating (1–5)"
                                value={data.rating}
                                onChange={(e) =>
                                    setData('rating', Number(e.target.value))
                                }
                                className={INPUT}
                            >
                                {[5, 4, 3, 2, 1].map((r) => (
                                    <option key={r} value={r}>
                                        {r} star{r !== 1 ? 's' : ''}
                                    </option>
                                ))}
                            </GlassSelect>
                        </div>
                        <div className="sm:col-span-2">
                            <label className={LABEL}>Comment</label>
                            <textarea
                                aria-label="Comment"
                                placeholder="What the client said..."
                                value={data.comment}
                                onChange={(e) =>
                                    setData('comment', e.target.value)
                                }
                                rows={4}
                                className={INPUT}
                            />
                        </div>
                        <div>
                            <label className={LABEL}>Sort Order</label>
                            <input
                                aria-label="Sort Order"
                                type="number"
                                min={0}
                                value={data.sort_order}
                                onChange={(e) =>
                                    setData(
                                        'sort_order',
                                        Number(e.target.value),
                                    )
                                }
                                className={INPUT}
                            />
                        </div>
                        <div>
                            <label className={LABEL}>
                                Avatar{' '}
                                {testimonial?.image_url
                                    ? '(replace existing)'
                                    : '(optional)'}
                            </label>
                            {testimonial?.image_url && (
                                <img
                                    src={testimonial.image_url}
                                    alt={testimonial.name}
                                    loading="lazy"
                                    decoding="async"
                                    width={48}
                                    height={48}
                                    className="mb-2 h-12 w-12 rounded-full border border-white/10 object-cover"
                                />
                            )}
                            <div className="rounded-lg border border-dashed border-white/10 bg-white/2 p-4 transition-colors hover:bg-white/4">
                                <input
                                    aria-label="Avatar image"
                                    type="file"
                                    accept="image/*"
                                    onChange={(e) =>
                                        setData(
                                            'image',
                                            e.target.files?.[0] || null,
                                        )
                                    }
                                    className="block w-full text-sm text-zinc-400 outline-none file:mr-3 file:rounded-md file:border-0 file:bg-violet-600/80 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-violet-500"
                                />
                            </div>
                        </div>
                        <div className="flex items-center gap-3 sm:col-span-2">
                            <input
                                id="is_active"
                                type="checkbox"
                                checked={data.is_active}
                                onChange={(e) =>
                                    setData('is_active', e.target.checked)
                                }
                                className="h-4 w-4 rounded border-white/20 bg-white/5 accent-violet-500"
                            />
                            <label
                                htmlFor="is_active"
                                className="text-sm text-zinc-300"
                            >
                                Active (visible on homepage)
                            </label>
                        </div>
                    </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-3">
                    {onDone ? (
                        <CancelAction onClick={onDone} label="Cancel" />
                    ) : (
                        <CancelAction
                            href={adminRoutes.testimonials.index.url()}
                            label="Cancel"
                        />
                    )}
                    <SaveAction
                        label={
                            isEditing
                                ? 'Update Testimonial'
                                : 'Save Testimonial'
                        }
                        disabled={processing}
                        processing={processing}
                    />
                </div>
            </form>
        </>
    );
}

export default function TestimonialEdit({ testimonial }: Props) {
    return <TestimonialForm testimonial={testimonial} />;
}

TestimonialEdit.layout = (page: ReactNode) => (
    <AdminLayout title="Edit Testimonial">{page}</AdminLayout>
);
