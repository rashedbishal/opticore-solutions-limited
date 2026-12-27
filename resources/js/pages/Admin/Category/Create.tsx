import type { FormEventHandler, ReactNode } from 'react';
import { useForm } from '@inertiajs/react';

import { useState } from 'react';
import { CmsErrorDialog } from '@/components/Admin/CmsErrorDialog';
import IconPicker from '@/components/Admin/IconPicker';
import { CancelAction, SaveAction } from '@/components/Admin/RowActions';
import AdminLayout from '@/components/Layout/AdminLayout';
import adminRoutes from '@/routes/admin';

const INPUT =
    'block w-full rounded-lg border border-white/8 bg-white/4 px-4 py-2.5 text-sm text-white placeholder-white/20 transition-all outline-none focus:border-violet-500/50 focus:bg-violet-500/5';
const LABEL =
    'mb-1.5 block font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/70 uppercase';

function slugify(value: string): string {
    return value
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
}

export function CategoryForm({ onDone }: { onDone?: () => void }) {
    const [errorMessages, setErrorMessages] = useState<string[]>([]);
    const [slugEditedManually, setSlugEditedManually] = useState(false);
    const { data, setData, post, processing } = useForm({
        slug: '',
        label: '',
        description: '',
        sort_order: 0,
        icon: '',
        meta_title: '',
        meta_description: '',
        og_title: '',
        og_description: '',
    });

    const updateLabel = (value: string) => {
        setData((current) => ({
            ...current,
            label: value,
            slug: slugEditedManually ? current.slug : slugify(value),
        }));
    };

    const submit: FormEventHandler = (e) => {
        e.preventDefault();

        post(adminRoutes.categories.store.url(), {
            preserveScroll: true,
            onSuccess: () => onDone?.(),
            onError: (errs) =>
                setErrorMessages(
                    Object.values(errs).filter(Boolean) as string[],
                ),
        });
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
                        Add Category
                    </h1>
                )}

                <div
                    className={
                        onDone
                            ? ''
                            : 'relative overflow-hidden rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-8 backdrop-blur-sm'
                    }
                >
                    <div className="grid gap-6">
                        <div>
                            <label className={LABEL}>Label</label>
                            <input
                                aria-label="Label"
                                type="text"
                                value={data.label}
                                onChange={(e) => updateLabel(e.target.value)}
                                placeholder="e.g. Graphic Design"
                                className={INPUT}
                            />
                        </div>
                        <div>
                            <label className={LABEL}>
                                Slug{' '}
                                <span className="font-normal text-zinc-500 normal-case">
                                    (auto-generated from the label — edit to
                                    customize)
                                </span>
                            </label>
                            <input
                                aria-label="Slug (auto-generated from the label — edit to customize)"
                                type="text"
                                value={data.slug}
                                onChange={(e) => {
                                    setSlugEditedManually(true);
                                    setData('slug', e.target.value);
                                }}
                                placeholder="e.g. graphic-design"
                                className={`${INPUT} font-mono`}
                            />
                        </div>
                        <div>
                            <label className={LABEL}>Description</label>
                            <textarea
                                aria-label="Description"
                                value={data.description}
                                onChange={(e) =>
                                    setData('description', e.target.value)
                                }
                                rows={4}
                                placeholder="Short description shown for this category."
                                className={INPUT}
                            />
                        </div>
                        <div>
                            <label className={LABEL}>
                                Icon{' '}
                                <span className="font-normal text-zinc-500 normal-case">
                                    (shown on the home page&rsquo;s service
                                    buttons)
                                </span>
                            </label>
                            <IconPicker
                                value={data.icon}
                                onChange={(icon) => setData('icon', icon)}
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
                    </div>
                </div>

                <div
                    className={
                        onDone
                            ? ''
                            : 'relative overflow-hidden rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-8 backdrop-blur-sm'
                    }
                >
                    <p className={`${LABEL} mb-4`}>SEO / Meta</p>
                    <div className="grid gap-6 sm:grid-cols-2">
                        <div>
                            <label className={LABEL}>
                                Meta Title{' '}
                                <span className="font-normal text-zinc-500 normal-case">
                                    (max 160 chars)
                                </span>
                            </label>
                            <input
                                aria-label="Meta Title (max 160 chars)"
                                type="text"
                                value={data.meta_title}
                                onChange={(e) =>
                                    setData('meta_title', e.target.value)
                                }
                                maxLength={160}
                                placeholder="Leave blank to use the category label"
                                className={INPUT}
                            />
                        </div>
                        <div>
                            <label className={LABEL}>
                                OG Title{' '}
                                <span className="font-normal text-zinc-500 normal-case">
                                    (max 160 chars)
                                </span>
                            </label>
                            <input
                                aria-label="OG Title (max 160 chars)"
                                type="text"
                                value={data.og_title}
                                onChange={(e) =>
                                    setData('og_title', e.target.value)
                                }
                                maxLength={160}
                                placeholder="Leave blank to use meta title"
                                className={INPUT}
                            />
                        </div>
                        <div>
                            <label className={LABEL}>
                                Meta Description{' '}
                                <span className="font-normal text-zinc-500 normal-case">
                                    (max 320 chars)
                                </span>
                            </label>
                            <textarea
                                aria-label="Meta Description (max 320 chars)"
                                value={data.meta_description}
                                onChange={(e) =>
                                    setData('meta_description', e.target.value)
                                }
                                maxLength={320}
                                rows={3}
                                placeholder="Leave blank to use the category description"
                                className={INPUT}
                            />
                        </div>
                        <div>
                            <label className={LABEL}>
                                OG Description{' '}
                                <span className="font-normal text-zinc-500 normal-case">
                                    (max 320 chars)
                                </span>
                            </label>
                            <textarea
                                aria-label="OG Description (max 320 chars)"
                                value={data.og_description}
                                onChange={(e) =>
                                    setData('og_description', e.target.value)
                                }
                                maxLength={320}
                                rows={3}
                                placeholder="Leave blank to use meta description"
                                className={INPUT}
                            />
                        </div>
                    </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-3">
                    {onDone ? (
                        <CancelAction onClick={onDone} label="Cancel" />
                    ) : (
                        <CancelAction
                            href={adminRoutes.categories.index.url()}
                            label="Cancel"
                        />
                    )}
                    <SaveAction
                        label="Save Category"
                        disabled={processing}
                        processing={processing}
                    />
                </div>
            </form>
        </>
    );
}

export default function CategoryCreate() {
    return <CategoryForm />;
}

CategoryCreate.layout = (page: ReactNode) => (
    <AdminLayout title="Add Category">{page}</AdminLayout>
);
