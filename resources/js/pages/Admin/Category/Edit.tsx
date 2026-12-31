import type { FormEventHandler, ReactNode } from 'react';
import { useForm } from '@inertiajs/react';
import { Minus } from 'lucide-react';
import { useState } from 'react';
import GlassSelect from '@/cms-glass/GlassSelect';
import { CmsErrorDialog } from '@/components/Admin/CmsErrorDialog';
import IconPicker from '@/components/Admin/IconPicker';
import {
    AddAction,
    CancelAction,
    SaveAction,
} from '@/components/Admin/RowActions';
import AdminLayout from '@/components/Layout/AdminLayout';
import adminRoutes from '@/routes/admin';

const INPUT =
    'block w-full rounded-lg border border-white/8 bg-white/4 px-4 py-2.5 text-sm text-white placeholder-white/20 transition-all outline-none focus:border-violet-500/50 focus:bg-violet-500/5';
const LABEL =
    'mb-1.5 block font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/70 uppercase';

interface TitledItem {
    title: string;
    description: string;
}

interface CategoryData {
    version?: number;
    id: number;
    slug: string;
    label: string;
    description: string | null;
    sort_order: number;
    icon: string | null;
    scene: string | null;
    tile_color: string | null;
    meta_title: string | null;
    meta_description: string | null;
    og_title: string | null;
    og_description: string | null;
    is_active: boolean;
    process: TitledItem[];
}

interface Props {
    category: CategoryData;
    scenes: string[];
    tile_colors: string[];
}

export default function CategoryEdit({ category, scenes, tile_colors }: Props) {
    const [errorMessages, setErrorMessages] = useState<string[]>([]);
    const { data, setData, post, processing } = useForm({
        _method: 'PUT',
        _version: category.version ?? '',
        label: category.label,
        description: category.description ?? '',
        sort_order: category.sort_order,
        icon: category.icon ?? '',
        scene: category.scene ?? '',
        tile_color: category.tile_color ?? '',
        meta_title: category.meta_title ?? '',
        meta_description: category.meta_description ?? '',
        og_title: category.og_title ?? '',
        og_description: category.og_description ?? '',
        is_active: category.is_active,
        process: category.process,
    });

    const makeListHandlers = (key: 'process') => ({
        add: () => setData(key, [...data[key], { title: '', description: '' }]),
        remove: (index: number) =>
            setData(
                key,
                data[key].filter((_, i) => i !== index),
            ),
        update: (index: number, field: keyof TitledItem, value: string) =>
            setData(
                key,
                data[key].map((item, i) =>
                    i === index ? { ...item, [field]: value } : item,
                ),
            ),
    });

    const processHandlers = makeListHandlers('process');

    const submit: FormEventHandler = (e) => {
        e.preventDefault();

        if (!data.label.trim()) {
            setErrorMessages(['Category label is required.']);

            return;
        }

        post(adminRoutes.categories.update.url(category.id), {
            onError: (errs) =>
                setErrorMessages(
                    Object.values(errs).filter(Boolean) as string[],
                ),
        });
    };

    return (
        <div className="mx-auto max-w-4xl space-y-8">
            <CmsErrorDialog
                messages={errorMessages}
                onClose={() => setErrorMessages([])}
            />
            {/* The whole category form */}
            <form onSubmit={submit} className="space-y-6">
                <h1 className="text-2xl font-bold text-white">Edit Category</h1>

                <div className="relative overflow-hidden rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-8 backdrop-blur-sm">
                    <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-violet-500/40 to-transparent" />
                    <div className="grid gap-6">
                        <div>
                            <label
                                htmlFor="category-edit-slug"
                                className={LABEL}
                            >
                                Slug
                            </label>
                            <input
                                id="category-edit-slug"
                                aria-label="Slug"
                                type="text"
                                value={category.slug}
                                disabled
                                className={`${INPUT} cursor-not-allowed opacity-60`}
                            />
                            <p className="mt-1.5 text-xs text-zinc-500">
                                The slug cannot be changed after creation — it's
                                referenced by sub-categories, offers, orders,
                                and the public page URL.
                            </p>
                        </div>
                        <div>
                            <label
                                htmlFor="category-edit-label"
                                className={LABEL}
                            >
                                Label
                            </label>
                            <input
                                id="category-edit-label"
                                aria-label="Label"
                                type="text"
                                value={data.label}
                                onChange={(e) =>
                                    setData('label', e.target.value)
                                }
                                placeholder="e.g. Graphic Design"
                                className={INPUT}
                            />
                        </div>
                        <div>
                            <label
                                htmlFor="category-edit-description"
                                className={LABEL}
                            >
                                Description{' '}
                                <span className="font-normal text-zinc-500 normal-case">
                                    (shown on the service pages)
                                </span>
                            </label>
                            <textarea
                                id="category-edit-description"
                                value={data.description}
                                onChange={(e) =>
                                    setData('description', e.target.value)
                                }
                                rows={3}
                                className={INPUT}
                            />
                        </div>
                        <div className="grid gap-6 sm:grid-cols-2">
                            <div>
                                <label
                                    htmlFor="category-edit-sort-order"
                                    className={LABEL}
                                >
                                    Sort Order
                                </label>
                                <input
                                    id="category-edit-sort-order"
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
                            <div className="flex items-center gap-3 pt-7">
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
                                    Show on the website at /services/
                                    {category.slug}
                                </label>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="relative overflow-hidden rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-8 backdrop-blur-sm">
                    <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-violet-500/40 to-transparent" />
                    <h2 className="mb-1 text-base font-semibold tracking-wide text-white">
                        SEO
                    </h2>
                    <p className="mb-5 text-sm text-zinc-500">
                        Overrides the default title and description shown in
                        search results and social shares. Leave blank to use the
                        category label / description as fallbacks.
                    </p>
                    <div className="grid gap-6">
                        <div className="grid gap-6 sm:grid-cols-2">
                            <div>
                                <label
                                    htmlFor="category-edit-meta-title"
                                    className={LABEL}
                                >
                                    Meta Title{' '}
                                    <span className="font-normal text-zinc-500 normal-case">
                                        (max 160 chars)
                                    </span>
                                </label>
                                <input
                                    id="category-edit-meta-title"
                                    type="text"
                                    maxLength={160}
                                    value={data.meta_title}
                                    onChange={(e) =>
                                        setData('meta_title', e.target.value)
                                    }
                                    placeholder={category.label}
                                    className={INPUT}
                                />
                            </div>
                            <div>
                                <label
                                    htmlFor="category-edit-og-title"
                                    className={LABEL}
                                >
                                    OG Title{' '}
                                    <span className="font-normal text-zinc-500 normal-case">
                                        (social share title, max 160 chars)
                                    </span>
                                </label>
                                <input
                                    id="category-edit-og-title"
                                    type="text"
                                    maxLength={160}
                                    value={data.og_title}
                                    onChange={(e) =>
                                        setData('og_title', e.target.value)
                                    }
                                    placeholder={`${category.label} - Opticore Solutions Limited`}
                                    className={INPUT}
                                />
                            </div>
                        </div>
                        <div className="grid gap-6 sm:grid-cols-2">
                            <div>
                                <label
                                    htmlFor="category-edit-meta-description"
                                    className={LABEL}
                                >
                                    Meta Description{' '}
                                    <span className="font-normal text-zinc-500 normal-case">
                                        (max 320 chars)
                                    </span>
                                </label>
                                <textarea
                                    id="category-edit-meta-description"
                                    maxLength={320}
                                    rows={3}
                                    value={data.meta_description}
                                    onChange={(e) =>
                                        setData(
                                            'meta_description',
                                            e.target.value,
                                        )
                                    }
                                    placeholder={category.description ?? ''}
                                    className={INPUT}
                                />
                            </div>
                            <div>
                                <label
                                    htmlFor="category-edit-og-description"
                                    className={LABEL}
                                >
                                    OG Description{' '}
                                    <span className="font-normal text-zinc-500 normal-case">
                                        (social share description, max 320
                                        chars)
                                    </span>
                                </label>
                                <textarea
                                    id="category-edit-og-description"
                                    maxLength={320}
                                    rows={3}
                                    value={data.og_description}
                                    onChange={(e) =>
                                        setData(
                                            'og_description',
                                            e.target.value,
                                        )
                                    }
                                    placeholder={category.description ?? ''}
                                    className={INPUT}
                                />
                            </div>
                        </div>
                    </div>
                </div>

                <div className="relative overflow-hidden rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-8 backdrop-blur-sm">
                    <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-violet-500/40 to-transparent" />
                    <h2 className="mb-5 text-base font-semibold tracking-wide text-white">
                        Appearance on the website
                    </h2>
                    <div className="grid gap-6">
                        <div className="grid gap-6">
                            <div>
                                <label className={LABEL}>
                                    Icon{' '}
                                    <span className="font-normal text-zinc-500 normal-case">
                                        (the services page and the home page's
                                        service buttons)
                                    </span>
                                </label>
                                <IconPicker
                                    value={data.icon}
                                    onChange={(icon) => setData('icon', icon)}
                                />
                            </div>
                        </div>
                        <div className="grid gap-6 sm:grid-cols-2">
                            <div>
                                <label
                                    htmlFor="category-edit-scene"
                                    className={LABEL}
                                >
                                    Animated scene{' '}
                                    <span className="font-normal text-zinc-500 normal-case">
                                        (drawing on the Start now page)
                                    </span>
                                </label>
                                <GlassSelect
                                    id="category-edit-scene"
                                    value={data.scene}
                                    onChange={(e) =>
                                        setData('scene', e.target.value)
                                    }
                                    className={INPUT}
                                >
                                    <option value="">Automatic</option>
                                    {scenes.map((option) => (
                                        <option key={option} value={option}>
                                            {option}
                                        </option>
                                    ))}
                                </GlassSelect>
                            </div>
                            <div>
                                <label
                                    htmlFor="category-edit-tile-color"
                                    className={LABEL}
                                >
                                    Tile colour{' '}
                                    <span className="font-normal text-zinc-500 normal-case">
                                        (its tile on the Start now page)
                                    </span>
                                </label>
                                <GlassSelect
                                    id="category-edit-tile-color"
                                    value={data.tile_color}
                                    onChange={(e) =>
                                        setData('tile_color', e.target.value)
                                    }
                                    className={INPUT}
                                >
                                    <option value="">Automatic</option>
                                    {tile_colors.map((option) => (
                                        <option key={option} value={option}>
                                            {option}
                                        </option>
                                    ))}
                                </GlassSelect>
                            </div>
                        </div>
                    </div>
                </div>

                <TitledListSection
                    title="How it works"
                    description="Shown as numbered steps on the service pages."
                    items={data.process}
                    onAdd={processHandlers.add}
                    onRemove={processHandlers.remove}
                    onUpdate={processHandlers.update}
                />

                <div className="flex flex-wrap items-center justify-end gap-3">
                    <CancelAction
                        href={adminRoutes.categories.index.url()}
                        label="Cancel"
                    />
                    <SaveAction
                        label="Update Category"
                        disabled={processing}
                        processing={processing}
                    />
                </div>
            </form>
        </div>
    );
}

function TitledListSection({
    title,
    description,
    items,
    onAdd,
    onRemove,
    onUpdate,
    extra,
}: {
    extra?: (index: number) => ReactNode;
    title: string;
    description: string;
    items: TitledItem[];
    onAdd: () => void;
    onRemove: (index: number) => void;
    onUpdate: (index: number, field: keyof TitledItem, value: string) => void;
}) {
    return (
        <div className="relative overflow-hidden rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-6 backdrop-blur-sm">
            <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-violet-500/40 to-transparent" />
            <div className="mb-5 flex items-center justify-between">
                <div>
                    <h2 className="mb-1 text-base font-semibold tracking-wide text-white">
                        {title}
                    </h2>
                    <p className="text-sm text-zinc-400">{description}</p>
                </div>
                <span className="rounded-full border border-violet-500/20 bg-violet-500/10 px-3 py-1 font-mono text-[10px] tracking-wide text-violet-400">
                    {items.length} {items.length === 1 ? 'item' : 'items'}
                </span>
            </div>

            <div className="space-y-4">
                {items.map((item, index) => (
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
                                onClick={() => onRemove(index)}
                                className="shrink-0 rounded p-2 text-zinc-500 hover:bg-red-500/10 hover:text-red-400"
                                title="Remove"
                            >
                                <Minus className="h-3.5 w-3.5" />
                            </button>
                        </div>
                        <div className="space-y-3">
                            <input
                                aria-label="Title"
                                type="text"
                                value={item.title}
                                onChange={(e) =>
                                    onUpdate(index, 'title', e.target.value)
                                }
                                placeholder="Title"
                                className="block w-full rounded-lg border border-white/8 bg-white/4 px-3 py-2 text-sm text-white placeholder-white/20 transition-all outline-none focus:border-violet-500/50 focus:bg-violet-500/5"
                            />
                            <textarea
                                aria-label="Description"
                                value={item.description}
                                onChange={(e) =>
                                    onUpdate(
                                        index,
                                        'description',
                                        e.target.value,
                                    )
                                }
                                rows={2}
                                placeholder="Description"
                                className="block w-full rounded-lg border border-white/8 bg-white/4 px-3 py-2 text-sm text-white placeholder-white/20 transition-all outline-none focus:border-violet-500/50 focus:bg-violet-500/5"
                            />
                            {extra?.(index)}
                        </div>
                    </div>
                ))}

                {items.length === 0 && (
                    <div className="rounded-lg border border-dashed border-white/10 py-8 text-center">
                        <p className="text-sm text-zinc-500">
                            Nothing here yet
                        </p>
                    </div>
                )}
            </div>

            <AddAction label="Add Item" onClick={onAdd} />

            <p className="mt-4 text-xs text-zinc-500">
                Save these with the blue tick above.
            </p>
        </div>
    );
}

CategoryEdit.layout = (page: ReactNode) => (
    <AdminLayout title="Edit Category">{page}</AdminLayout>
);
