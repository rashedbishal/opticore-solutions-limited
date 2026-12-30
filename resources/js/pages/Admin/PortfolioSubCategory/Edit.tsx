import type { FormEventHandler, ReactNode } from 'react';
import { router, useForm } from '@inertiajs/react';
import {
    AlertTriangle,
    Check,
    Film,
    ImageIcon,
    Minus,
    Trash2,
    Upload,
    Loader2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { QUIET_SMALL } from '@/cms-glass/buttons';
import GlassSelect from '@/cms-glass/GlassSelect';
import { CmsDeleteDialog } from '@/components/Admin/CmsDeleteDialog';
import { CmsErrorDialog } from '@/components/Admin/CmsErrorDialog';
import {
    AddAction,
    CancelAction,
    SaveAction,
} from '@/components/Admin/RowActions';
import AdminLayout from '@/components/Layout/AdminLayout';
import adminRoutes from '@/routes/admin';

interface GalleryItem {
    id: number;
    media_path: string | null;
    media_type: 'image' | 'video' | 'youtube';
    youtube_video_id: string | null;
    alt: string | null;
    status: 'processing' | 'ready' | 'failed';
    error: string | null;
}

interface SubCategory {
    version?: number;
    id: number;
    category_slug: string;
    name: string;
    slug: string;
    description: string | null;
    meta_title: string | null;
    meta_description: string | null;
    og_title: string | null;
    og_description: string | null;
    image_url: string | null;
    image_status: 'processing' | 'failed' | null;
    image_error: string | null;
    sort_order: number;
    faqs: Array<{ question: string; answer: string }>;
    gallery: GalleryItem[];
}

interface Props {
    subCategory: SubCategory;
    categories: Record<string, string>;
}

function slugify(value: string): string {
    return value
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
}

export default function PortfolioSubCategoryEdit({
    subCategory,
    categories,
}: Props) {
    const [errorMessages, setErrorMessages] = useState<string[]>([]);
    const [deleteTarget, setDeleteTarget] = useState<(() => void) | null>(null);
    const [deleteName, setDeleteName] = useState('');
    const requestDelete = (action: () => void, name = '') => {
        setDeleteName(name);
        setDeleteTarget(() => action);
    };
    const confirmDelete = () => {
        deleteTarget?.();
        setDeleteTarget(null);
    };
    const cancelDelete = () => setDeleteTarget(null);

    const { data, setData, post, processing } = useForm({
        _method: 'PUT',
        _version: subCategory.version ?? '',
        category_slug: subCategory.category_slug,
        name: subCategory.name,
        slug: subCategory.slug,
        description: subCategory.description || '',
        meta_title: subCategory.meta_title || '',
        meta_description: subCategory.meta_description || '',
        og_title: subCategory.og_title || '',
        og_description: subCategory.og_description || '',
        image: null as File | null,
        remove_image: false,
        sort_order: subCategory.sort_order,
        faqs: subCategory.faqs as Array<{ question: string; answer: string }>,
    });

    const [fileInputKey, setFileInputKey] = useState(0);
    const [fileSizeError, setFileSizeError] = useState<string | null>(null);

    const {
        data: galleryData,
        setData: setGalleryData,
        post: postGallery,
        processing: galleryProcessing,
        reset: resetGallery,
    } = useForm({
        media: null as File | null,
        youtube_url: '',
        caption: '',
    });

    const { delete: destroyMedia, processing: destroyProcessing } = useForm();

    // while a thumbnail or a gallery file is being converted, look again every few seconds
    const anyProcessing =
        subCategory.image_status === 'processing' ||
        subCategory.gallery.some((item) => item.status === 'processing');

    useEffect(() => {
        if (!anyProcessing) {
            return;
        }

        const timer = setInterval(
            () => router.reload({ only: ['subCategory'] }),
            3000,
        );

        return () => clearInterval(timer);
    }, [anyProcessing]);

    const addFaq = () => {
        setData('faqs', [...data.faqs, { question: '', answer: '' }]);
    };

    const removeFaq = (index: number) => {
        setData(
            'faqs',
            data.faqs.filter((_, i) => i !== index),
        );
    };

    const updateFaq = (
        index: number,
        field: 'question' | 'answer',
        value: string,
    ) => {
        const updated = data.faqs.map((faq, i) =>
            i === index ? { ...faq, [field]: value } : faq,
        );
        setData('faqs', updated);
    };

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        const v: string[] = [];

        if (!data.name.trim()) {
            v.push('Sub-category name is required.');
        }

        if (v.length > 0) {
            setErrorMessages(v);

            return;
        }

        post(adminRoutes.subCategories.update.url(subCategory.slug), {
            forceFormData: true,
            onError: (errs) =>
                setErrorMessages(
                    Object.values(errs).filter(Boolean) as string[],
                ),
        });
    };

    const uploadMedia: FormEventHandler = (e) => {
        e.preventDefault();
        postGallery(
            adminRoutes.subCategories.gallery.store.url(subCategory.slug),
            {
                forceFormData: true,
                onSuccess: () => {
                    resetGallery();
                    setFileInputKey((k) => k + 1);
                },
                onError: (errs) =>
                    setErrorMessages(
                        Object.values(errs).filter(Boolean) as string[],
                    ),
            },
        );
    };

    const removeMedia = (portfolioId: number) => {
        requestDelete(
            () => {
                destroyMedia(
                    adminRoutes.subCategories.gallery.destroy.url({
                        sub_category: subCategory.slug,
                        portfolio: portfolioId,
                    }),
                );
            },
            subCategory.gallery.find((item) => item.id === portfolioId)?.alt ??
                undefined,
        );
    };

    return (
        <div className="mx-auto max-w-4xl space-y-8">
            <CmsErrorDialog
                messages={errorMessages}
                onClose={() => setErrorMessages([])}
            />
            <CmsDeleteDialog
                open={deleteTarget !== null}
                name={deleteName}
                onConfirm={confirmDelete}
                onCancel={cancelDelete}
            />
            <h1 className="text-2xl font-bold text-white">Edit Sub-Category</h1>

            {/* Main details form */}
            <div className="relative overflow-hidden rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-6 backdrop-blur-sm">
                <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-violet-500/40 to-transparent" />
                <form onSubmit={submit} className="max-w-2xl space-y-6">
                    {/* Category */}
                    <div>
                        <label
                            htmlFor="portfolio-sub-category-edit-parent-category"
                            className="mb-1.5 block font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/70 uppercase"
                        >
                            Parent Category
                        </label>
                        <GlassSelect
                            id="portfolio-sub-category-edit-parent-category"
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
                        <label
                            htmlFor="portfolio-sub-category-edit-name"
                            className="mb-1.5 block font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/70 uppercase"
                        >
                            Name
                        </label>
                        <input
                            id="portfolio-sub-category-edit-name"
                            aria-label="Name"
                            type="text"
                            value={data.name}
                            onChange={(e) => setData('name', e.target.value)}
                            className="block w-full rounded-lg border border-white/8 bg-white/4 px-4 py-2.5 text-sm text-white placeholder-white/20 transition-all outline-none focus:border-violet-500/50 focus:bg-violet-500/5"
                        />
                    </div>

                    {/* Slug */}
                    <div>
                        <div className="mb-1.5 flex items-center justify-between">
                            <label className="font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/70 uppercase">
                                Slug
                            </label>
                            <button
                                type="button"
                                onClick={() =>
                                    setData('slug', slugify(data.name))
                                }
                                className={QUIET_SMALL}
                            >
                                ↺ Regenerate from name
                            </button>
                        </div>
                        <input
                            aria-label="Slug"
                            type="text"
                            value={data.slug}
                            onChange={(e) => setData('slug', e.target.value)}
                            className="block w-full rounded-lg border border-white/8 bg-white/4 px-4 py-2.5 font-mono text-sm text-white placeholder-white/20 transition-all outline-none focus:border-violet-500/50 focus:bg-violet-500/5"
                        />
                        <p className="mt-1.5 text-xs text-zinc-500">
                            Changing the slug updates the public URL — update
                            any existing links.
                        </p>
                    </div>

                    {/* Description */}
                    <div>
                        <label
                            htmlFor="portfolio-sub-category-edit-description"
                            className="mb-1.5 block font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/70 uppercase"
                        >
                            Description
                        </label>
                        <textarea
                            id="portfolio-sub-category-edit-description"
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
                        <label
                            htmlFor="portfolio-sub-category-edit-thumbnail-image"
                            className="mb-1.5 block font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/70 uppercase"
                        >
                            Thumbnail Image
                        </label>
                        <div className="mt-2 mb-3 flex flex-wrap items-center gap-4">
                            <div className="flex h-24 w-40 items-center justify-center overflow-hidden rounded-md border border-white/10 bg-zinc-900">
                                {subCategory.image_url && !data.remove_image ? (
                                    <img
                                        src={subCategory.image_url}
                                        alt="Current thumbnail"
                                        loading="lazy"
                                        decoding="async"
                                        className="h-full w-full object-cover"
                                    />
                                ) : (
                                    <span className="flex flex-col items-center gap-1 text-xs text-zinc-500">
                                        <ImageIcon className="h-6 w-6" />
                                        No thumbnail
                                    </span>
                                )}
                            </div>
                            <div className="space-y-2">
                                {subCategory.image_status === 'processing' ? (
                                    <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 font-mono text-[10px] tracking-wide text-amber-400 uppercase">
                                        <Loader2 className="h-3 w-3 animate-spin" />{' '}
                                        Processing
                                    </span>
                                ) : subCategory.image_status === 'failed' ? (
                                    <span className="inline-flex items-center gap-1.5 rounded-full border border-red-500/30 bg-red-500/10 px-2.5 py-1 font-mono text-[10px] tracking-wide text-red-400 uppercase">
                                        <AlertTriangle className="h-3 w-3" />{' '}
                                        Failed
                                    </span>
                                ) : subCategory.image_url ? (
                                    <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 font-mono text-[10px] tracking-wide text-emerald-400 uppercase">
                                        <Check className="h-3 w-3" /> Ready
                                    </span>
                                ) : null}
                                {subCategory.image_status === 'processing' && (
                                    <p className="max-w-sm text-xs text-amber-400">
                                        The new thumbnail is being converted. It
                                        shows here when it is ready
                                        {subCategory.image_url
                                            ? '; the old one stays until then.'
                                            : '.'}
                                    </p>
                                )}
                                {subCategory.image_status === 'failed' && (
                                    <p className="max-w-sm text-xs text-red-400">
                                        The new thumbnail could not be
                                        converted:{' '}
                                        {subCategory.image_error ??
                                            'unknown reason'}
                                        . Choose another picture.
                                    </p>
                                )}
                            </div>
                        </div>
                        <input
                            id="portfolio-sub-category-edit-thumbnail-image"
                            key={`thumb-${fileInputKey}`}
                            type="file"
                            accept="image/*"
                            onChange={(e) => {
                                const file = e.target.files?.[0] ?? null;

                                if (file && file.size > 20 * 1024 * 1024) {
                                    setErrorMessages([
                                        `The picture is too large (${(file.size / 1024 / 1024).toFixed(1)} MB). The maximum is 20 MB.`,
                                    ]);
                                    e.target.value = '';
                                    setData('image', null);

                                    return;
                                }

                                setData('image', file);

                                if (file) {
                                    setData('remove_image', false);
                                }
                            }}
                            className="block w-full rounded-lg border border-white/8 bg-white/4 px-4 py-2.5 text-sm text-zinc-400 outline-none file:mr-3 file:rounded-md file:border-0 file:bg-violet-600/80 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-violet-500"
                        />
                        <p className="mt-1 text-xs text-zinc-500">
                            Any picture format (JPG, PNG, WebP, GIF, HEIC, AVIF
                            and more), up to 20 MB. It is converted to a small
                            WebP.
                            {subCategory.image_url &&
                                ' Leave empty to keep the current image.'}
                        </p>
                        {(subCategory.image_url ||
                            subCategory.image_status) && (
                            <div className="mt-2">
                                {data.remove_image ? (
                                    <p className="text-xs text-amber-400">
                                        The thumbnail will be removed when you
                                        press Save.{' '}
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setData('remove_image', false)
                                            }
                                            className="underline"
                                        >
                                            Undo
                                        </button>
                                    </p>
                                ) : (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setData('remove_image', true);
                                            setData('image', null);
                                            setFileInputKey((k) => k + 1);
                                        }}
                                        className="inline-flex items-center gap-1.5 rounded-md border border-red-500/30 bg-red-500/10 px-3 py-1.5 text-xs font-semibold text-red-300 hover:bg-red-500/20"
                                    >
                                        <Trash2 className="h-3.5 w-3.5" />{' '}
                                        Remove thumbnail
                                    </button>
                                )}
                            </div>
                        )}
                    </div>

                    {/* Sort Order */}
                    <div>
                        <label
                            htmlFor="portfolio-sub-category-edit-sort-order"
                            className="mb-1.5 block font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/70 uppercase"
                        >
                            Sort Order
                        </label>
                        <input
                            id="portfolio-sub-category-edit-sort-order"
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

                    <div className="flex justify-end gap-4 border-t border-violet-500/10 pt-4">
                        <CancelAction
                            href={adminRoutes.subCategories.index.url()}
                            label="Cancel"
                        />
                        <SaveAction
                            label="Update Sub-Category"
                            disabled={processing}
                            processing={processing}
                        />
                    </div>
                </form>
            </div>

            {/* SEO section */}
            <div className="relative overflow-hidden rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-6 backdrop-blur-sm">
                <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-violet-500/40 to-transparent" />
                <h2 className="mb-1 text-base font-semibold tracking-wide text-white">
                    SEO
                </h2>
                <p className="mb-5 text-sm text-zinc-500">
                    Overrides the default title and description for search
                    results and social shares. Leave blank to use the
                    sub-category name / description as fallbacks.
                </p>
                <div className="grid gap-6">
                    <div className="grid gap-6 sm:grid-cols-2">
                        <div>
                            <label
                                htmlFor="portfolio-sub-category-edit-meta-title"
                                className="mb-1.5 block font-mono text-[10px] tracking-[0.18em] text-violet-400/60 uppercase"
                            >
                                Meta Title{' '}
                                <span className="text-zinc-600 normal-case">
                                    (max 160)
                                </span>
                            </label>
                            <input
                                id="portfolio-sub-category-edit-meta-title"
                                type="text"
                                maxLength={160}
                                value={data.meta_title}
                                onChange={(e) =>
                                    setData('meta_title', e.target.value)
                                }
                                placeholder={subCategory.name}
                                className="block w-full rounded-lg border border-white/8 bg-white/4 px-3 py-2 text-sm text-white placeholder-white/20 transition-all outline-none focus:border-violet-500/50 focus:bg-violet-500/5"
                            />
                        </div>
                        <div>
                            <label
                                htmlFor="portfolio-sub-category-edit-og-title"
                                className="mb-1.5 block font-mono text-[10px] tracking-[0.18em] text-violet-400/60 uppercase"
                            >
                                OG Title{' '}
                                <span className="text-zinc-600 normal-case">
                                    (social, max 160)
                                </span>
                            </label>
                            <input
                                id="portfolio-sub-category-edit-og-title"
                                type="text"
                                maxLength={160}
                                value={data.og_title}
                                onChange={(e) =>
                                    setData('og_title', e.target.value)
                                }
                                placeholder={`${subCategory.name} — Opticore Solutions Limited`}
                                className="block w-full rounded-lg border border-white/8 bg-white/4 px-3 py-2 text-sm text-white placeholder-white/20 transition-all outline-none focus:border-violet-500/50 focus:bg-violet-500/5"
                            />
                        </div>
                    </div>
                    <div className="grid gap-6 sm:grid-cols-2">
                        <div>
                            <label
                                htmlFor="portfolio-sub-category-edit-meta-description"
                                className="mb-1.5 block font-mono text-[10px] tracking-[0.18em] text-violet-400/60 uppercase"
                            >
                                Meta Description{' '}
                                <span className="text-zinc-600 normal-case">
                                    (max 320)
                                </span>
                            </label>
                            <textarea
                                id="portfolio-sub-category-edit-meta-description"
                                maxLength={320}
                                rows={3}
                                value={data.meta_description}
                                onChange={(e) =>
                                    setData('meta_description', e.target.value)
                                }
                                placeholder={subCategory.description ?? ''}
                                className="block w-full resize-none rounded-lg border border-white/8 bg-white/4 px-3 py-2 text-sm text-white placeholder-white/20 transition-all outline-none focus:border-violet-500/50 focus:bg-violet-500/5"
                            />
                        </div>
                        <div>
                            <label
                                htmlFor="portfolio-sub-category-edit-og-description"
                                className="mb-1.5 block font-mono text-[10px] tracking-[0.18em] text-violet-400/60 uppercase"
                            >
                                OG Description{' '}
                                <span className="text-zinc-600 normal-case">
                                    (social, max 320)
                                </span>
                            </label>
                            <textarea
                                id="portfolio-sub-category-edit-og-description"
                                maxLength={320}
                                rows={3}
                                value={data.og_description}
                                onChange={(e) =>
                                    setData('og_description', e.target.value)
                                }
                                placeholder={subCategory.description ?? ''}
                                className="block w-full resize-none rounded-lg border border-white/8 bg-white/4 px-3 py-2 text-sm text-white placeholder-white/20 transition-all outline-none focus:border-violet-500/50 focus:bg-violet-500/5"
                            />
                        </div>
                    </div>
                </div>
            </div>

            {/* FAQ section */}
            <div className="relative overflow-hidden rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-6 backdrop-blur-sm">
                <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-violet-500/40 to-transparent" />
                <div className="mb-5 flex items-center justify-between">
                    <div>
                        <h2 className="mb-5 text-base font-semibold tracking-wide text-white">
                            FAQs
                        </h2>
                        <p className="mt-0.5 text-sm text-zinc-400">
                            Questions and answers shown in the FAQ section on
                            the public page.
                        </p>
                    </div>
                    <span className="rounded-full border border-violet-500/20 bg-violet-500/10 px-3 py-1 font-mono text-[10px] tracking-wide text-violet-400">
                        {data.faqs.length}{' '}
                        {data.faqs.length === 1 ? 'question' : 'questions'}
                    </span>
                </div>

                <div className="space-y-4">
                    {data.faqs.map((faq, index) => (
                        <div
                            key={index}
                            className="rounded-lg border border-white/8 bg-white/4 p-4"
                        >
                            <div className="mb-3 flex items-start justify-between gap-3">
                                <span className="mt-0.5 font-mono text-[10px] font-semibold tracking-wider text-violet-400/50">
                                    #{index + 1}
                                </span>
                                <button
                                    type="button"
                                    onClick={() => removeFaq(index)}
                                    className="shrink-0 rounded p-2 text-zinc-500 hover:bg-red-500/10 hover:text-red-400"
                                    title="Remove FAQ"
                                >
                                    <Minus className="h-3.5 w-3.5" />
                                </button>
                            </div>

                            <div className="space-y-3">
                                <div>
                                    <label className="mb-1 block font-mono text-[10px] tracking-[0.18em] text-violet-400/60 uppercase">
                                        Question
                                    </label>
                                    <input
                                        aria-label="Question"
                                        type="text"
                                        value={faq.question}
                                        onChange={(e) =>
                                            updateFaq(
                                                index,
                                                'question',
                                                e.target.value,
                                            )
                                        }
                                        placeholder="e.g. How long does it take?"
                                        className="block w-full rounded-lg border border-white/8 bg-white/4 px-3 py-2 text-sm text-white placeholder-white/20 transition-all outline-none focus:border-violet-500/50 focus:bg-violet-500/5"
                                    />
                                </div>

                                <div>
                                    <label className="mb-1 block font-mono text-[10px] tracking-[0.18em] text-violet-400/60 uppercase">
                                        Answer
                                    </label>
                                    <textarea
                                        aria-label="Answer"
                                        value={faq.answer}
                                        onChange={(e) =>
                                            updateFaq(
                                                index,
                                                'answer',
                                                e.target.value,
                                            )
                                        }
                                        rows={3}
                                        placeholder="Provide a clear, helpful answer…"
                                        className="block w-full rounded-lg border border-white/8 bg-white/4 px-3 py-2 text-sm text-white placeholder-white/20 transition-all outline-none focus:border-violet-500/50 focus:bg-violet-500/5"
                                    />
                                </div>
                            </div>
                        </div>
                    ))}

                    {data.faqs.length === 0 && (
                        <div className="rounded-lg border border-dashed border-white/10 py-8 text-center">
                            <p className="text-sm text-zinc-500">No FAQs yet</p>
                        </div>
                    )}
                </div>

                <AddAction label="Add FAQ" onClick={addFaq} />

                <p className="mt-4 text-xs text-zinc-500">
                    Save these with the blue tick above.
                </p>
            </div>

            {/* Gallery section */}
            <div className="relative overflow-hidden rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-6 backdrop-blur-sm">
                <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-violet-500/40 to-transparent" />
                <div className="mb-5 flex items-center justify-between">
                    <div>
                        <h2 className="mb-5 text-base font-semibold tracking-wide text-white">
                            Gallery
                        </h2>
                        <p className="mt-0.5 text-sm text-zinc-400">
                            Images and videos shown in the slideshow on the
                            public page. Newest items appear first.
                        </p>
                    </div>
                    <span className="rounded-full border border-violet-500/20 bg-violet-500/10 px-3 py-1 font-mono text-[10px] tracking-wide text-violet-400">
                        {subCategory.gallery.length}{' '}
                        {subCategory.gallery.length === 1 ? 'item' : 'items'}
                    </span>
                </div>

                {/* Existing gallery items */}
                {subCategory.gallery.length > 0 ? (
                    <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                        {subCategory.gallery.map((item) => (
                            <div
                                key={item.id}
                                className="group relative overflow-hidden rounded-lg border border-white/10 bg-zinc-800"
                            >
                                {/* Thumbnail */}
                                <div className="aspect-video w-full overflow-hidden bg-zinc-900">
                                    {item.media_type === 'youtube' &&
                                    item.youtube_video_id ? (
                                        <img
                                            src={`https://i.ytimg.com/vi/${item.youtube_video_id}/hqdefault.jpg`}
                                            alt={item.alt ?? ''}
                                            loading="lazy"
                                            decoding="async"
                                            className="h-full w-full object-cover"
                                        />
                                    ) : item.status === 'processing' ? (
                                        <div className="flex h-full flex-col items-center justify-center gap-1 text-amber-400">
                                            <Loader2 className="h-6 w-6 animate-spin" />
                                            <span className="font-mono text-[10px] tracking-wide uppercase">
                                                Processing
                                            </span>
                                        </div>
                                    ) : item.status === 'failed' ? (
                                        <div
                                            title={
                                                item.error ??
                                                'The file could not be converted.'
                                            }
                                            className="flex h-full flex-col items-center justify-center gap-1 px-2 text-center text-red-400"
                                        >
                                            <AlertTriangle className="h-6 w-6" />
                                            <span className="font-mono text-[10px] tracking-wide uppercase">
                                                Failed
                                            </span>
                                            <span className="line-clamp-2 text-[10px] text-red-300/80">
                                                {item.error}
                                            </span>
                                        </div>
                                    ) : item.media_path ? (
                                        item.media_type === 'video' ? (
                                            <video
                                                src={item.media_path}
                                                className="h-full w-full object-cover"
                                                muted
                                                preload="metadata"
                                            />
                                        ) : (
                                            <img
                                                src={item.media_path}
                                                alt={item.alt ?? ''}
                                                loading="lazy"
                                                decoding="async"
                                                className="h-full w-full object-cover"
                                            />
                                        )
                                    ) : (
                                        <div className="flex h-full items-center justify-center">
                                            <ImageIcon className="h-8 w-8 text-zinc-600" />
                                        </div>
                                    )}
                                </div>

                                {/* Type badge */}
                                <div className="absolute top-2 left-2">
                                    {item.media_type === 'youtube' ? (
                                        <span className="cms-on-picture flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium">
                                            <Film className="h-3 w-3" />
                                            YouTube
                                        </span>
                                    ) : item.media_type === 'video' ? (
                                        <span className="cms-on-picture flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium">
                                            <Film className="h-3 w-3" />
                                            Video
                                        </span>
                                    ) : (
                                        <span className="cms-on-picture flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium">
                                            <ImageIcon className="h-3 w-3" />
                                            Image
                                        </span>
                                    )}
                                </div>

                                {/* Caption overlay */}
                                {item.alt && (
                                    <div className="cms-on-picture absolute inset-x-0 bottom-0 px-2.5 py-1.5">
                                        <p className="truncate text-xs">
                                            {item.alt}
                                        </p>
                                    </div>
                                )}

                                {/* Delete button */}
                                <button
                                    type="button"
                                    onClick={() => removeMedia(item.id)}
                                    disabled={destroyProcessing}
                                    data-plain
                                    className="absolute top-2 right-2 flex h-10 w-10 items-center justify-center rounded-full bg-red-600 text-white shadow-md ring-1 ring-white/80 hover:bg-red-700 disabled:opacity-50"
                                    title="Remove from gallery"
                                    aria-label="Remove from gallery"
                                >
                                    <Trash2 className="h-4 w-4 text-white" />
                                </button>
                            </div>
                        ))}
                    </div>
                ) : (
                    <div className="mb-6 rounded-lg border border-dashed border-white/10 py-10 text-center">
                        <ImageIcon className="mx-auto mb-2 h-8 w-8 text-zinc-600" />
                        <p className="text-sm text-zinc-500">
                            No gallery items yet
                        </p>
                    </div>
                )}

                {/* Upload form */}
                <form
                    onSubmit={uploadMedia}
                    className="border-t border-violet-500/10 pt-5"
                >
                    <p className="mb-3 text-sm font-medium text-zinc-300">
                        Add Media
                    </p>
                    <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
                        <div className="flex-1 sm:min-w-[14rem]">
                            <label
                                htmlFor="portfolio-sub-category-edit-file"
                                className="mb-1.5 block font-mono text-[10px] tracking-[0.18em] text-violet-400/60 uppercase"
                            >
                                File{' '}
                                <span className="font-normal text-zinc-500 normal-case">
                                    (any picture, up to 20 MB, or any video, up
                                    to 300 MB; it is converted)
                                </span>
                            </label>
                            <input
                                id="portfolio-sub-category-edit-file"
                                key={fileInputKey}
                                type="file"
                                accept="image/*,video/*"
                                onChange={(e) => {
                                    const file = e.target.files?.[0] ?? null;

                                    const limitMb = file?.type.startsWith(
                                        'image/',
                                    )
                                        ? 20
                                        : 300;

                                    if (
                                        file &&
                                        file.size > limitMb * 1024 * 1024
                                    ) {
                                        setFileSizeError(
                                            `File is too large (${(file.size / 1024 / 1024).toFixed(1)} MB). Maximum allowed size is ${limitMb} MB.`,
                                        );
                                        setGalleryData('media', null);
                                    } else {
                                        setFileSizeError(null);
                                        setGalleryData('media', file);
                                    }
                                }}
                                className="block w-full rounded-lg border border-white/8 bg-white/4 px-4 py-2.5 text-sm text-zinc-400 outline-none file:mr-3 file:rounded-md file:border-0 file:bg-violet-600/80 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-violet-500"
                            />
                            {fileSizeError && (
                                <p className="mt-1.5 font-mono text-[10px] text-red-400">
                                    {fileSizeError}
                                </p>
                            )}
                        </div>
                        <div className="sm:w-64">
                            <label
                                htmlFor="portfolio-sub-category-edit-youtube"
                                className="mb-1.5 block font-mono text-[10px] tracking-[0.18em] text-violet-400/60 uppercase"
                            >
                                or a YouTube link
                            </label>
                            <input
                                id="portfolio-sub-category-edit-youtube"
                                type="url"
                                value={galleryData.youtube_url}
                                onChange={(e) =>
                                    setGalleryData(
                                        'youtube_url',
                                        e.target.value,
                                    )
                                }
                                placeholder="https://www.youtube.com/watch?v=…"
                                className="block w-full rounded-lg border border-white/8 bg-white/4 px-4 py-2.5 text-sm text-white placeholder-white/20 transition-all outline-none focus:border-violet-500/50 focus:bg-violet-500/5"
                            />
                        </div>
                        <div className="sm:w-56">
                            <label
                                htmlFor="portfolio-sub-category-edit-caption"
                                className="mb-1.5 block font-mono text-[10px] tracking-[0.18em] text-violet-400/60 uppercase"
                            >
                                Caption{' '}
                                <span className="font-normal text-zinc-500 normal-case">
                                    (shown in gallery)
                                </span>
                            </label>
                            <input
                                id="portfolio-sub-category-edit-caption"
                                type="text"
                                value={galleryData.caption}
                                onChange={(e) =>
                                    setGalleryData('caption', e.target.value)
                                }
                                placeholder="e.g. Brand Identity — TechFlow"
                                className="block w-full rounded-lg border border-white/8 bg-white/4 px-4 py-2.5 text-sm text-white placeholder-white/20 transition-all outline-none focus:border-violet-500/50 focus:bg-violet-500/5"
                            />
                        </div>
                        <button
                            type="submit"
                            disabled={
                                galleryProcessing ||
                                (!galleryData.media &&
                                    !galleryData.youtube_url.trim()) ||
                                !!fileSizeError
                            }
                            className="relative flex shrink-0 items-center gap-2 overflow-hidden rounded-lg border border-violet-400/30 bg-gradient-to-br from-violet-600 via-violet-500 to-cyan-500 px-4 py-2.5 text-sm font-semibold text-white shadow-[0_0_22px_rgba(124,58,237,0.45),inset_0_1px_0_rgba(255,255,255,0.12)] transition-all before:pointer-events-none before:absolute before:inset-0 before:-translate-x-full before:-skew-x-12 before:bg-gradient-to-r before:from-transparent before:via-white/10 before:to-transparent before:transition-transform before:duration-500 hover:border-violet-400/50 hover:from-violet-500 hover:via-violet-400 hover:to-cyan-400 hover:shadow-[0_0_38px_rgba(124,58,237,0.65),inset_0_1px_0_rgba(255,255,255,0.2)] hover:before:translate-x-full disabled:opacity-50"
                        >
                            {galleryProcessing ? (
                                <>
                                    <Loader2 className="h-4 w-4 animate-spin" />{' '}
                                    Uploading…
                                </>
                            ) : (
                                <>
                                    <Upload className="h-4 w-4" /> Add
                                </>
                            )}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}

PortfolioSubCategoryEdit.layout = (page: ReactNode) => (
    <AdminLayout title="Edit Sub-Category">{page}</AdminLayout>
);
