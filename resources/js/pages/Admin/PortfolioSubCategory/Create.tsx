import type { FormEventHandler, ReactNode } from 'react';
import { useForm } from '@inertiajs/react';

import { useState } from 'react';
import GlassSelect from '@/cms-glass/GlassSelect';
import { CmsErrorDialog } from '@/components/Admin/CmsErrorDialog';
import { CancelAction, SaveAction } from '@/components/Admin/RowActions';
import AdminLayout from '@/components/Layout/AdminLayout';
import adminRoutes from '@/routes/admin';

interface Props {
    categories: Record<string, string>;
}

function slugify(value: string): string {
    return value
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
}

export function PortfolioSubCategoryForm({
    categories,
    onDone,
}: Props & { onDone?: () => void }) {
    const categoryKeys = Object.keys(categories);

    const [errorMessages, setErrorMessages] = useState<string[]>([]);
    const [slugEditedManually, setSlugEditedManually] = useState(false);
    const { data, setData, post, processing } = useForm({
        category_slug: categoryKeys[0] ?? '',
        name: '',
        slug: '',
        description: '',
        price: '',
        rating: '5.0',
        reviews_count: 0,
        image: null as File | null,
        sort_order: 0,
        meta_title: '',
        meta_description: '',
        og_title: '',
        og_description: '',
    });

    const updateName = (value: string) => {
        setData((current) => ({
            ...current,
            name: value,
            slug: slugEditedManually ? current.slug : slugify(value),
        }));
    };

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        const v: string[] = [];

        if (!data.category_slug) {
            v.push('Please select a parent category.');
        }

        if (!data.name.trim()) {
            v.push('Sub-category name is required.');
        }

        if (v.length > 0) {
            setErrorMessages(v);

            return;
        }

        post(adminRoutes.subCategories.store.url(), {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => onDone?.(),
            onError: (errs) =>
                setErrorMessages(
                    Object.values(errs).filter(Boolean) as string[],
                ),
        });
    };

    return (
        <div className={onDone ? '' : 'mx-auto max-w-2xl'}>
            <CmsErrorDialog
                messages={errorMessages}
                onClose={() => setErrorMessages([])}
            />
            {!onDone && (
                <h1 className="mb-6 text-2xl font-bold text-white">
                    Create Sub-Category
                </h1>
            )}
            <div
                className={
                    onDone
                        ? ''
                        : 'relative overflow-hidden rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-6 backdrop-blur-sm'
                }
            >
                <form onSubmit={submit} className="space-y-6">
                    {/* Category */}
                    <div>
                        <label className="mb-1.5 block font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/70 uppercase">
                            Parent Category
                        </label>
                        <GlassSelect
                            aria-label="Parent Category"
                            value={data.category_slug}
                            onChange={(e) =>
                                setData('category_slug', e.target.value)
                            }
                            className="block w-full rounded-lg border border-white/8 bg-white/4 px-4 py-2.5 text-sm text-white placeholder-white/20 transition-all outline-none focus:border-violet-500/50 focus:bg-violet-500/5"
                        >
                            {Object.entries(categories).map(([slug, label]) => (
                                <option key={slug} value={slug}>
                                    {label}
                                </option>
                            ))}
                        </GlassSelect>
                    </div>

                    {/* Name */}
                    <div>
                        <label className="mb-1.5 block font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/70 uppercase">
                            Name
                        </label>
                        <input
                            aria-label="Name"
                            type="text"
                            value={data.name}
                            onChange={(e) => updateName(e.target.value)}
                            placeholder="e.g. Logo & Identity"
                            className="block w-full rounded-lg border border-white/8 bg-white/4 px-4 py-2.5 text-sm text-white placeholder-white/20 transition-all outline-none focus:border-violet-500/50 focus:bg-violet-500/5"
                        />
                    </div>

                    {/* Slug */}
                    <div>
                        <label className="mb-1.5 block font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/70 uppercase">
                            Slug{' '}
                            <span className="font-normal text-zinc-500 normal-case">
                                (auto-generated from name — edit to customize)
                            </span>
                        </label>
                        <input
                            aria-label="Slug (auto-generated from name — edit to customize)"
                            type="text"
                            value={data.slug}
                            onChange={(e) => {
                                setSlugEditedManually(true);
                                setData('slug', e.target.value);
                            }}
                            placeholder="e.g. logo-identity"
                            className="block w-full rounded-lg border border-white/8 bg-white/4 px-4 py-2.5 font-mono text-sm text-white placeholder-white/20 transition-all outline-none focus:border-violet-500/50 focus:bg-violet-500/5"
                        />
                    </div>

                    {/* Description */}
                    <div>
                        <label className="mb-1.5 block font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/70 uppercase">
                            Description
                        </label>
                        <textarea
                            aria-label="Description"
                            value={data.description}
                            onChange={(e) =>
                                setData('description', e.target.value)
                            }
                            rows={3}
                            className="block w-full rounded-lg border border-white/8 bg-white/4 px-4 py-2.5 text-sm text-white placeholder-white/20 transition-all outline-none focus:border-violet-500/50 focus:bg-violet-500/5"
                        />
                    </div>

                    <div>
                        <label className="mb-1.5 block font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/70 uppercase">
                            Starting Price
                        </label>
                        <input
                            aria-label="Starting Price"
                            type="text"
                            value={data.price}
                            onChange={(e) => setData('price', e.target.value)}
                            placeholder="e.g. 500 BDT"
                            className="block w-full rounded-lg border border-white/8 bg-white/4 px-4 py-2.5 text-sm text-white placeholder-white/20 transition-all outline-none focus:border-violet-500/50 focus:bg-violet-500/5"
                        />
                    </div>

                    <div className="grid gap-6 sm:grid-cols-2">
                        <div>
                            <label className="mb-1.5 block font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/70 uppercase">
                                Rating
                            </label>
                            <input
                                aria-label="Rating"
                                type="number"
                                min="0"
                                max="5"
                                step="0.1"
                                value={data.rating}
                                onChange={(e) =>
                                    setData('rating', e.target.value)
                                }
                                className="block w-full rounded-lg border border-white/8 bg-white/4 px-4 py-2.5 text-sm text-white placeholder-white/20 transition-all outline-none focus:border-violet-500/50 focus:bg-violet-500/5"
                            />
                        </div>

                        <div>
                            <label className="mb-1.5 block font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/70 uppercase">
                                Reviews Count
                            </label>
                            <input
                                aria-label="Reviews Count"
                                type="number"
                                min="0"
                                value={data.reviews_count}
                                onChange={(e) =>
                                    setData(
                                        'reviews_count',
                                        Number.parseInt(e.target.value) || 0,
                                    )
                                }
                                className="block w-full rounded-lg border border-white/8 bg-white/4 px-4 py-2.5 text-sm text-white placeholder-white/20 transition-all outline-none focus:border-violet-500/50 focus:bg-violet-500/5"
                            />
                        </div>
                    </div>

                    <div>
                        <label className="mb-1.5 block font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/70 uppercase">
                            Image
                        </label>
                        <input
                            aria-label="Image"
                            type="file"
                            accept="image/*"
                            onChange={(e) =>
                                setData('image', e.target.files?.[0] ?? null)
                            }
                            className="block w-full rounded-lg border border-white/8 bg-white/4 px-4 py-2.5 text-sm text-zinc-400 outline-none file:mr-3 file:rounded-md file:border-0 file:bg-violet-600/80 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-violet-500"
                        />
                    </div>

                    {/* Sort Order */}
                    <div>
                        <label className="mb-1.5 block font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/70 uppercase">
                            Sort Order
                        </label>
                        <input
                            aria-label="Sort Order"
                            type="number"
                            value={data.sort_order}
                            onChange={(e) =>
                                setData(
                                    'sort_order',
                                    Number.parseInt(e.target.value) || 0,
                                )
                            }
                            className="block w-64 rounded-lg border border-white/8 bg-white/4 px-4 py-2.5 text-sm text-white placeholder-white/20 transition-all outline-none focus:border-violet-500/50 focus:bg-violet-500/5"
                        />
                    </div>

                    {/* SEO / Meta */}
                    <div className="border-t border-violet-500/10 pt-6">
                        <p className="mb-4 font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/70 uppercase">
                            SEO / Meta
                        </p>
                        <div className="grid gap-6 sm:grid-cols-2">
                            <div>
                                <label className="mb-1.5 block font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/70 uppercase">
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
                                    placeholder="Leave blank to use the sub-category name"
                                    className="block w-full rounded-lg border border-white/8 bg-white/4 px-4 py-2.5 text-sm text-white placeholder-white/20 transition-all outline-none focus:border-violet-500/50 focus:bg-violet-500/5"
                                />
                            </div>
                            <div>
                                <label className="mb-1.5 block font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/70 uppercase">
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
                                    className="block w-full rounded-lg border border-white/8 bg-white/4 px-4 py-2.5 text-sm text-white placeholder-white/20 transition-all outline-none focus:border-violet-500/50 focus:bg-violet-500/5"
                                />
                            </div>
                            <div>
                                <label className="mb-1.5 block font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/70 uppercase">
                                    Meta Description{' '}
                                    <span className="font-normal text-zinc-500 normal-case">
                                        (max 320 chars)
                                    </span>
                                </label>
                                <textarea
                                    aria-label="Meta Description (max 320 chars)"
                                    value={data.meta_description}
                                    onChange={(e) =>
                                        setData(
                                            'meta_description',
                                            e.target.value,
                                        )
                                    }
                                    maxLength={320}
                                    rows={3}
                                    placeholder="Leave blank to use the description"
                                    className="block w-full rounded-lg border border-white/8 bg-white/4 px-4 py-2.5 text-sm text-white placeholder-white/20 transition-all outline-none focus:border-violet-500/50 focus:bg-violet-500/5"
                                />
                            </div>
                            <div>
                                <label className="mb-1.5 block font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/70 uppercase">
                                    OG Description{' '}
                                    <span className="font-normal text-zinc-500 normal-case">
                                        (max 320 chars)
                                    </span>
                                </label>
                                <textarea
                                    aria-label="OG Description (max 320 chars)"
                                    value={data.og_description}
                                    onChange={(e) =>
                                        setData(
                                            'og_description',
                                            e.target.value,
                                        )
                                    }
                                    maxLength={320}
                                    rows={3}
                                    placeholder="Leave blank to use meta description"
                                    className="block w-full rounded-lg border border-white/8 bg-white/4 px-4 py-2.5 text-sm text-white placeholder-white/20 transition-all outline-none focus:border-violet-500/50 focus:bg-violet-500/5"
                                />
                            </div>
                        </div>
                    </div>

                    <div className="flex justify-end gap-4 border-t border-violet-500/10 pt-4">
                        {onDone ? (
                            <CancelAction onClick={onDone} label="Cancel" />
                        ) : (
                            <CancelAction
                                href={adminRoutes.subCategories.index.url()}
                                label="Cancel"
                            />
                        )}
                        <SaveAction
                            label="Create Sub-Category"
                            disabled={processing}
                            processing={processing}
                        />
                    </div>
                </form>
            </div>
        </div>
    );
}

export default function PortfolioSubCategoryCreate({ categories }: Props) {
    return <PortfolioSubCategoryForm categories={categories} />;
}

PortfolioSubCategoryCreate.layout = (page: ReactNode) => (
    <AdminLayout title="Add Sub-Category">{page}</AdminLayout>
);
