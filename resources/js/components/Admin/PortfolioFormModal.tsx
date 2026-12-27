import type { FormEventHandler } from 'react';
import { Link, useForm } from '@inertiajs/react';
import { Film, PlayCircle, X } from 'lucide-react';
import { useState, useEffect } from 'react';
import GlassSelect from '@/cms-glass/GlassSelect';
import { CmsErrorDialog } from '@/components/Admin/CmsErrorDialog';
import CmsModal from '@/components/Admin/CmsModal';
import { CancelAction, SaveAction } from '@/components/Admin/RowActions';
import adminRoutes from '@/routes/admin';

interface SubCategory {
    id: number;
    name: string;
    slug: string;
}

export interface EditablePortfolio {
    id: number;
    title: string;
    category: string | null;
    sub_category_id: number | null;
    alt: string | null;
    media_path: string | null;
    media_type: 'image' | 'video' | 'youtube';
    youtube_video_id: string | null;
}

interface Props {
    categories: Record<string, string>;
    subCategoriesByCategory: Record<string, SubCategory[]>;
}

type MediaSource = 'file' | 'youtube';

export function PortfolioFormModal({
    open,
    onClose,
    categories,
    subCategoriesByCategory,
    portfolio,
}: Props & {
    open: boolean;
    onClose: () => void;
    /** the portfolio being edited; leave out to add a new one */
    portfolio?: EditablePortfolio | null;
}) {
    const isEditing = !!portfolio;
    const categoryKeys = Object.keys(categories);
    const [selectedCategory, setSelectedCategory] = useState(
        portfolio?.category || (categoryKeys[0] ?? ''),
    );
    const initialSource: MediaSource =
        portfolio?.media_type === 'youtube' ? 'youtube' : 'file';
    const [mediaSource, setMediaSource] = useState<MediaSource>(initialSource);

    const [errorMessages, setErrorMessages] = useState<string[]>([]);
    const { data, setData, post, processing, reset } = useForm({
        _method: portfolio ? 'PUT' : 'POST',
        title: portfolio?.title ?? '',
        sub_category_id: (portfolio?.sub_category_id ?? '') as string | number,
        alt: portfolio?.alt ?? '',
        media_source: initialSource,
        media: null as File | null,
        youtube_url: portfolio?.youtube_video_id
            ? `https://www.youtube.com/watch?v=${portfolio.youtube_video_id}`
            : '',
    });

    const currentSubCategories =
        subCategoriesByCategory[selectedCategory] || [];

    // Reset sub_category_id when category changes if the current one is not in the new category
    useEffect(() => {
        if (currentSubCategories.length > 0) {
            // Pick first sub-category by default if none selected or if switching categories
            const exists = currentSubCategories.some(
                (s) => s.id === Number(data.sub_category_id),
            );

            if (!exists) {
                setData('sub_category_id', currentSubCategories[0].id);
            }
        } else {
            setData('sub_category_id', '');
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [selectedCategory]);

    const handleMediaSourceChange = (source: MediaSource) => {
        setMediaSource(source);
        setData('media_source', source);
    };

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        const v: string[] = [];

        if (!data.sub_category_id) {
            v.push('Please select a sub-category.');
        }

        if (mediaSource === 'file' && !data.media && !isEditing) {
            v.push('A media file (image or video) is required.');
        }

        if (mediaSource === 'youtube' && !data.youtube_url.trim()) {
            v.push('A YouTube URL is required.');
        }

        if (v.length > 0) {
            setErrorMessages(v);

            return;
        }

        post(
            portfolio
                ? adminRoutes.portfolios.update.url(portfolio.id)
                : adminRoutes.portfolios.store.url(),
            {
                forceFormData: true,
                preserveScroll: true,
                onSuccess: () => {
                    reset();
                    onClose();
                },
                onError: (errs) =>
                    setErrorMessages(
                        Object.values(errs).filter(Boolean) as string[],
                    ),
            },
        );
    };

    return (
        <CmsModal
            open={open}
            onClose={onClose}
            label={isEditing ? 'Edit portfolio' : 'Add portfolio'}
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto"
        >
            <CmsErrorDialog
                messages={errorMessages}
                onClose={() => setErrorMessages([])}
            />
            <div className="mb-6 flex items-center justify-between">
                <h2 className="text-xl font-bold text-white">
                    {isEditing ? 'Edit Portfolio' : 'Add Portfolio'}
                </h2>
                <button
                    type="button"
                    data-icon
                    aria-label="Close"
                    title="Close"
                    onClick={onClose}
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center text-zinc-400"
                >
                    <X className="h-4 w-4" />
                </button>
            </div>
            <div>
                <form onSubmit={submit} className="space-y-6">
                    {/* Title */}
                    <div>
                        <label className="mb-1.5 block font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/70 uppercase">
                            Title
                        </label>
                        <input
                            aria-label="Title"
                            type="text"
                            value={data.title}
                            onChange={(e) => setData('title', e.target.value)}
                            className="block w-full rounded-lg border border-white/8 bg-white/4 px-4 py-2.5 text-sm text-white placeholder-white/20 transition-all outline-none focus:border-violet-500/50 focus:bg-violet-500/5"
                        />
                    </div>

                    {/* Category Selection (UI only, to filter sub-categories) */}
                    <div>
                        <label className="mb-1.5 block font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/70 uppercase">
                            Category
                        </label>
                        <GlassSelect
                            aria-label="Category"
                            value={selectedCategory}
                            onChange={(e) =>
                                setSelectedCategory(e.target.value)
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

                    {/* Sub-Category Selection (Actual field sent to server) */}
                    <div>
                        <label className="mb-1.5 block font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/70 uppercase">
                            Sub-Category
                        </label>
                        <GlassSelect
                            aria-label="Sub-Category"
                            value={data.sub_category_id}
                            onChange={(e) =>
                                setData('sub_category_id', e.target.value)
                            }
                            className="block w-full rounded-lg border border-white/8 bg-white/4 px-4 py-2.5 text-sm text-white placeholder-white/20 transition-all outline-none focus:border-violet-500/50 focus:bg-violet-500/5"
                        >
                            <option value="">Select a sub-category</option>
                            {currentSubCategories.map((sub) => (
                                <option key={sub.id} value={sub.id}>
                                    {sub.name}
                                </option>
                            ))}
                        </GlassSelect>
                        {currentSubCategories.length === 0 && (
                            <p className="mt-1 text-xs text-amber-400">
                                No sub-categories found for this category.
                                Please{' '}
                                <Link
                                    href={adminRoutes.subCategories.create.url()}
                                    className="underline"
                                >
                                    create one first
                                </Link>
                                .
                            </p>
                        )}
                    </div>

                    {/* Alt / Description */}
                    <div>
                        <label className="mb-1.5 block font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/70 uppercase">
                            Alt / Description
                        </label>
                        <input
                            aria-label="Alt / Description"
                            type="text"
                            value={data.alt}
                            onChange={(e) => setData('alt', e.target.value)}
                            className="block w-full rounded-lg border border-white/8 bg-white/4 px-4 py-2.5 text-sm text-white placeholder-white/20 transition-all outline-none focus:border-violet-500/50 focus:bg-violet-500/5"
                        />
                    </div>

                    {/* Media Source Toggle */}
                    <div>
                        <label className="mb-2 block font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/70 uppercase">
                            Media Source
                        </label>
                        <div className="flex gap-2">
                            <button
                                type="button"
                                onClick={() => handleMediaSourceChange('file')}
                                className={`flex items-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-semibold transition-all ${
                                    mediaSource === 'file'
                                        ? 'border-violet-500/50 bg-violet-500/15 text-violet-300'
                                        : 'border-white/8 bg-white/4 text-zinc-400 hover:border-white/15 hover:text-zinc-200'
                                }`}
                            >
                                <Film className="h-4 w-4" />
                                Upload File
                            </button>
                            <button
                                type="button"
                                onClick={() =>
                                    handleMediaSourceChange('youtube')
                                }
                                className={`flex items-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-semibold transition-all ${
                                    mediaSource === 'youtube'
                                        ? 'border-red-500/50 bg-red-500/15 text-red-300'
                                        : 'border-white/8 bg-white/4 text-zinc-400 hover:border-white/15 hover:text-zinc-200'
                                }`}
                            >
                                <PlayCircle className="h-4 w-4" />
                                YouTube Video
                            </button>
                        </div>
                    </div>

                    {/* File Upload (shown when source = file) */}
                    {mediaSource === 'file' && (
                        <div>
                            {portfolio?.media_path &&
                                portfolio.media_type !== 'youtube' && (
                                    <div className="mb-4">
                                        <p className="mb-1.5 font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/70 uppercase">
                                            Current Media
                                        </p>
                                        {portfolio.media_type === 'video' ? (
                                            <video
                                                src={portfolio.media_path}
                                                muted
                                                preload="metadata"
                                                className="h-24 w-40 rounded-lg border border-white/10 object-cover"
                                            />
                                        ) : (
                                            <img
                                                src={portfolio.media_path}
                                                alt="Current"
                                                loading="lazy"
                                                decoding="async"
                                                width={160}
                                                height={96}
                                                className="h-24 w-40 rounded-lg border border-white/10 object-cover"
                                            />
                                        )}
                                    </div>
                                )}
                            <label className="mb-1.5 block font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/70 uppercase">
                                {isEditing ? 'Replace Media' : 'Media'}{' '}
                                <span className="font-normal text-zinc-500 normal-case">
                                    {isEditing
                                        ? '(Leave empty to keep current)'
                                        : '(Image or Video)'}
                                </span>
                            </label>
                            <p className="mb-2 text-xs text-zinc-500">
                                Accepted: JPG, PNG, WEBP, GIF, MP4, MOV, AVI,
                                WEBM · Max 100MB
                            </p>
                            <input
                                aria-label="Media file"
                                type="file"
                                accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/quicktime,video/x-msvideo,video/webm"
                                onChange={(e) =>
                                    setData(
                                        'media',
                                        e.target.files?.[0] || null,
                                    )
                                }
                                className="block w-full rounded-lg border border-white/8 bg-white/4 px-4 py-2.5 text-sm text-zinc-400 outline-none file:mr-3 file:rounded-md file:border-0 file:bg-violet-600/80 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-violet-500"
                            />
                        </div>
                    )}

                    {/* YouTube URL (shown when source = youtube) */}
                    {mediaSource === 'youtube' && (
                        <div>
                            <label className="mb-1.5 block font-mono text-[10px] font-medium tracking-[0.18em] text-red-400/80 uppercase">
                                YouTube URL
                            </label>
                            <p className="mb-2 text-xs text-zinc-500">
                                Paste any YouTube link — e.g.
                                https://youtu.be/dQw4w9WgXcQ or
                                https://www.youtube.com/watch?v=dQw4w9WgXcQ
                            </p>
                            <input
                                aria-label="YouTube URL"
                                type="url"
                                value={data.youtube_url}
                                onChange={(e) =>
                                    setData('youtube_url', e.target.value)
                                }
                                placeholder="https://youtu.be/..."
                                className="block w-full rounded-lg border border-red-500/20 bg-red-500/5 px-4 py-2.5 text-sm text-white placeholder-white/20 transition-all outline-none focus:border-red-500/40 focus:bg-red-500/8"
                            />
                            {/* Live preview thumbnail */}
                            {data.youtube_url.trim() && (
                                <div className="mt-3 flex items-center gap-3">
                                    <img
                                        src={`https://img.youtube.com/vi/${extractVideoId(data.youtube_url)}/mqdefault.jpg`}
                                        alt="YouTube thumbnail preview"
                                        className="h-16 w-28 rounded-lg border border-white/10 object-cover"
                                        onError={(e) => {
                                            e.currentTarget.style.display =
                                                'none';
                                        }}
                                    />
                                    <span className="text-xs text-zinc-500">
                                        Thumbnail preview
                                    </span>
                                </div>
                            )}
                        </div>
                    )}

                    <div className="flex justify-end gap-4 border-t border-violet-500/10 pt-4">
                        <CancelAction onClick={onClose} label="Cancel" />
                        <SaveAction
                            label={
                                isEditing
                                    ? 'Update Portfolio'
                                    : 'Save Portfolio'
                            }
                            disabled={processing}
                            processing={processing}
                        />
                    </div>
                </form>
            </div>
        </CmsModal>
    );
}

/**
 * Extract YouTube video ID from a URL for thumbnail preview.
 */
function extractVideoId(url: string): string {
    const patterns = [
        /youtu\.be\/([\w-]{11})/,
        /youtube\.com\/watch\?.*v=([\w-]{11})/,
        /youtube\.com\/embed\/([\w-]{11})/,
        /youtube\.com\/shorts\/([\w-]{11})/,
    ];

    for (const pattern of patterns) {
        const match = url.match(pattern);

        if (match) {
            return match[1];
        }
    }

    return '';
}
