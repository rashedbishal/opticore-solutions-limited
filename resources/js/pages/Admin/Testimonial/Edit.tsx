import type { FormEventHandler, ReactNode } from 'react';
import { useForm } from '@inertiajs/react';

import { useState } from 'react';
import { CmsErrorDialog } from '@/components/Admin/CmsErrorDialog';
import { CancelAction, SaveAction } from '@/components/Admin/RowActions';
import AdminLayout from '@/components/Layout/AdminLayout';
import adminRoutes from '@/routes/admin';

interface TestimonialData {
    version?: number;
    id: number;
    name: string;
    company: string;
    role: string;
    description: string;
    sort_order: number;
    is_active: boolean;
}

interface Props {
    testimonial: TestimonialData;
}

const DESCRIPTION_MAX = 150;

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
        ...(isEditing
            ? { _method: 'PUT', _version: testimonial?.version ?? '' }
            : {}),
        name: testimonial?.name ?? '',
        company: testimonial?.company ?? '',
        role: testimonial?.role ?? '',
        description: testimonial?.description ?? '',
        sort_order: testimonial?.sort_order ?? 0,
        is_active: testimonial?.is_active ?? true,
    });

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        post(
            isEditing
                ? adminRoutes.testimonials.update.url(testimonial!.id)
                : adminRoutes.testimonials.store.url(),
            {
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
                        <div className="sm:col-span-2">
                            <label className={LABEL}>
                                Description{' '}
                                <span className="text-white/30 normal-case">
                                    ({data.description.length}/{DESCRIPTION_MAX}
                                    )
                                </span>
                            </label>
                            <textarea
                                aria-label="Description"
                                placeholder="What the client said (shown big on the Clients Success card)..."
                                value={data.description}
                                maxLength={DESCRIPTION_MAX}
                                onChange={(e) =>
                                    setData('description', e.target.value)
                                }
                                rows={3}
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
