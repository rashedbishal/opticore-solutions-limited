import type { FormEvent, ReactNode } from 'react';
import { router, useForm } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowDown,
    ArrowUp,
    Check,
    Film,
    Loader2,
    Info,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import GlassSelect from '@/cms-glass/GlassSelect';
import { CmsDeleteDialog } from '@/components/Admin/CmsDeleteDialog';
import FormModal from '@/components/Admin/FormModal';
import {
    AddAction,
    CancelAction,
    DeleteAction,
    EditAction,
} from '@/components/Admin/RowActions';
import AdminLayout from '@/components/Layout/AdminLayout';
import adminRoutes from '@/routes/admin';

type ListKey = 'reels' | 'swarm';

interface HomeVideo {
    id: number;
    kind: 'video' | 'image';
    category_id: number | null;
    category: string | null;
    title: string;
    description: string | null;
    status: 'processing' | 'ready' | 'failed';
    error: string | null;
    is_active: boolean;
    url: string | null;
    poster: string | null;
    duration: number | null;
    size_bytes: number | null;
    width: number | null;
    height: number | null;
}

interface Category {
    id: number;
    label: string;
}

interface Props {
    lists: Record<ListKey, HomeVideo[]>;
    categories: Category[];
    maxUploadKb: number;
    maxImageKb: number;
    maxSeconds: number;
    maxDescription: number;
}

const TABS: { key: ListKey; label: string; hint: string }[] = [
    {
        key: 'reels',
        label: 'Reels',
        hint: 'The band of panels that circles the logo as you start scrolling. It always shows 8 panels. With fewer than 8 videos they repeat in order to fill them; with more, the others come round one after another as the band turns.',
    },
    {
        key: 'swarm',
        label: 'Swarm',
        hint: 'The mosaic of tiles that drifts behind the logo. Each video or image belongs to a category; when a visitor picks a category on the home page, the tiles that come in next show that category. With many items, the others come in over time.',
    },
];

const TH =
    'px-4 py-3 text-left font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/60 uppercase';

function formatSize(bytes: number | null): string {
    if (!bytes) {
        return '';
    }

    return bytes < 1048576
        ? `${Math.round(bytes / 1024)} KB`
        : `${(bytes / 1048576).toFixed(1)} MB`;
}

/**
 * A short preview of a description for the list. It is cut here, not with CSS (truncate): the glass layer measures
 * text that CSS only hides, and the long hidden text ran under the Edit and Delete buttons and left dark spots by them.
 */
function preview(text: string): string {
    return text.length > 110 ? `${text.slice(0, 110).trimEnd()}\u2026` : text;
}

function StatusChip({ video }: { video: HomeVideo }) {
    if (video.status === 'processing') {
        return (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 font-mono text-[10px] tracking-wide text-amber-400 uppercase">
                <Loader2 className="h-3 w-3 animate-spin" /> Processing
            </span>
        );
    }

    if (video.status === 'failed') {
        return (
            <span
                title={video.error ?? 'The video could not be converted.'}
                className="inline-flex items-center gap-1.5 rounded-full border border-red-500/30 bg-red-500/10 px-2.5 py-1 font-mono text-[10px] tracking-wide text-red-400 uppercase"
            >
                <AlertTriangle className="h-3 w-3" /> Failed
            </span>
        );
    }

    return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 font-mono text-[10px] tracking-wide text-emerald-400 uppercase">
            <Check className="h-3 w-3" /> Ready
        </span>
    );
}

/** The Add and Edit form (a file is needed to add; to edit it only replaces the video). */
function VideoForm({
    list,
    video,
    categories,
    maxUploadKb,
    maxImageKb,
    maxSeconds,
    maxDescription,
    onDone,
}: {
    list: ListKey;
    video: HomeVideo | null;
    categories: Category[];
    maxUploadKb: number;
    maxImageKb: number;
    maxSeconds: number;
    maxDescription: number;
    onDone: () => void;
}) {
    const isEditing = video !== null;
    const { data, setData, post, processing, errors, progress } = useForm({
        _method: isEditing ? 'PUT' : 'POST',
        list,
        title: video?.title ?? '',
        description: video?.description ?? '',
        is_active: video?.is_active ?? true,
        category_id: video?.category_id ? String(video.category_id) : '',
        file: null as File | null,
    });

    const submit = (e: FormEvent) => {
        e.preventDefault();
        post(
            isEditing
                ? adminRoutes.homeVideos.update.url(video.id)
                : adminRoutes.homeVideos.store.url(),
            {
                forceFormData: true,
                preserveScroll: true,
                onSuccess: () => onDone(),
            },
        );
    };

    const LABEL =
        'mb-1.5 block font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/70 uppercase';

    return (
        <form onSubmit={submit} className="space-y-6">
            <div>
                <label className={LABEL} htmlFor="hv-title">
                    Title{' '}
                    <span className="font-normal text-zinc-500 normal-case">
                        {list === 'reels'
                            ? '(shown on the home page when the reel is hovered)'
                            : '(only for you in the CMS)'}
                    </span>
                </label>
                <input
                    id="hv-title"
                    type="text"
                    value={data.title}
                    onChange={(e) => setData('title', e.target.value)}
                    maxLength={120}
                    className="block w-full text-sm"
                    placeholder="Leave empty to use the file name"
                />
                {errors.title && (
                    <p className="mt-1 text-xs text-red-400">{errors.title}</p>
                )}
            </div>

            {list === 'swarm' && (
                <div>
                    <label className={LABEL} htmlFor="hv-category">
                        Category{' '}
                        <span className="font-normal text-zinc-500 normal-case">
                            (the tile shows when a visitor picks this category)
                        </span>
                    </label>
                    <GlassSelect
                        id="hv-category"
                        value={data.category_id}
                        onChange={(e) => setData('category_id', e.target.value)}
                        className="block w-full text-sm"
                    >
                        <option value="">Choose a category</option>
                        {categories.map((category) => (
                            <option key={category.id} value={category.id}>
                                {category.label}
                            </option>
                        ))}
                    </GlassSelect>
                    {errors.category_id && (
                        <p className="mt-1 text-xs text-red-400">
                            {errors.category_id}
                        </p>
                    )}
                </div>
            )}

            {list === 'reels' && (
                <div>
                    <label className={LABEL} htmlFor="hv-description">
                        Description{' '}
                        <span className="font-normal text-zinc-500 normal-case">
                            (shown under the title, optional)
                        </span>
                    </label>
                    <textarea
                        id="hv-description"
                        value={data.description}
                        onChange={(e) => setData('description', e.target.value)}
                        maxLength={maxDescription}
                        rows={3}
                        className="block w-full text-sm"
                        placeholder="A short line about this video"
                    />
                    <p className="mt-1 text-right text-xs text-zinc-500">
                        {data.description.length}/{maxDescription}
                    </p>
                    {errors.description && (
                        <p className="mt-1 text-xs text-red-400">
                            {errors.description}
                        </p>
                    )}
                </div>
            )}

            <div>
                <label className={LABEL} htmlFor="hv-file">
                    {isEditing
                        ? list === 'swarm'
                            ? 'Replace the video or image'
                            : 'Replace the video'
                        : list === 'swarm'
                          ? 'Video or image file'
                          : 'Video file'}{' '}
                    <span className="font-normal text-zinc-500 normal-case">
                        {isEditing
                            ? '(leave empty to keep the current one)'
                            : ''}
                    </span>
                </label>
                <input
                    id="hv-file"
                    type="file"
                    accept={
                        list === 'swarm'
                            ? 'video/*,image/*,.mkv,.mov,.avi,.wmv,.flv,.mts,.m2ts,.3gp'
                            : 'video/*,.mkv,.mov,.avi,.wmv,.flv,.mts,.m2ts,.3gp'
                    }
                    onChange={(e) =>
                        setData('file', e.target.files?.[0] ?? null)
                    }
                    className="block w-full text-sm"
                />
                <p className="mt-2 text-xs text-zinc-500">
                    Any video format, up to {Math.round(maxUploadKb / 1024)} MB.
                    It is converted to WebM: the first {maxSeconds} seconds, no
                    sound, at most 640 px wide. It goes live when it shows
                    Ready.
                    {list === 'swarm' && (
                        <>
                            {' '}
                            An image of any format (up to{' '}
                            {Math.round(maxImageKb / 1024)} MB) is converted to
                            a compressed WebP, at most 1000 px on its longest
                            side.
                        </>
                    )}
                </p>
                {errors.file && (
                    <p className="mt-1 text-xs text-red-400">{errors.file}</p>
                )}
                {progress && (
                    <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10">
                        <div
                            className="h-full bg-gradient-to-r from-violet-500 to-cyan-400 transition-all"
                            style={{ width: `${progress.percentage ?? 0}%` }}
                        />
                    </div>
                )}
            </div>

            {isEditing && (
                <label className="flex items-center gap-3 text-sm text-zinc-300">
                    <input
                        type="checkbox"
                        checked={data.is_active}
                        onChange={(e) => setData('is_active', e.target.checked)}
                    />
                    Active (shown on the home page)
                </label>
            )}

            <div className="flex items-center justify-end gap-3 border-t border-violet-500/10 pt-4">
                <CancelAction onClick={onDone} label="Cancel" />
                <button
                    type="submit"
                    data-icon
                    aria-label={isEditing ? 'Update video' : 'Upload video'}
                    title={isEditing ? 'Update video' : 'Upload video'}
                    disabled={
                        processing ||
                        (!isEditing && !data.file) ||
                        (list === 'swarm' && !data.category_id)
                    }
                    className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-violet-600 to-cyan-500 px-0 py-0 text-white disabled:opacity-50"
                >
                    {processing ? (
                        <Loader2 className="h-5 w-5 animate-spin" />
                    ) : (
                        <Check className="h-5 w-5" />
                    )}
                </button>
            </div>
        </form>
    );
}

export default function HomeVideosIndex({
    lists,
    categories,
    maxUploadKb,
    maxImageKb,
    maxSeconds,
    maxDescription,
}: Props) {
    const [tab, setTab] = useState<ListKey>('reels');
    const [formOpen, setFormOpen] = useState(false);
    const [editing, setEditing] = useState<HomeVideo | null>(null);
    const [deleting, setDeleting] = useState<HomeVideo | null>(null);

    const videos = lists[tab];
    const current = TABS.find((t) => t.key === tab)!;
    const anyProcessing = [...lists.reels, ...lists.swarm].some(
        (v) => v.status === 'processing',
    );

    // while a video is being converted, look again every few seconds
    useEffect(() => {
        if (!anyProcessing) {
            return;
        }

        const timer = setInterval(
            () => router.reload({ only: ['lists'] }),
            3000,
        );

        return () => clearInterval(timer);
    }, [anyProcessing]);

    const move = (video: HomeVideo, direction: 'up' | 'down') =>
        router.post(
            adminRoutes.homeVideos.move.url(video.id),
            { direction },
            { preserveScroll: true },
        );

    const toggleActive = (video: HomeVideo) =>
        router.put(
            adminRoutes.homeVideos.update.url(video.id),
            { title: video.title, is_active: !video.is_active },
            { preserveScroll: true },
        );

    const confirmDelete = () => {
        if (deleting) {
            router.delete(adminRoutes.homeVideos.destroy.url(deleting.id), {
                preserveScroll: true,
            });
        }

        setDeleting(null);
    };

    return (
        <div className="space-y-6">
            <CmsDeleteDialog
                open={deleting !== null}
                name={deleting?.title ?? undefined}
                onConfirm={confirmDelete}
                onCancel={() => setDeleting(null)}
            />
            <FormModal
                open={formOpen}
                onClose={() => setFormOpen(false)}
                title={
                    editing
                        ? 'Edit video'
                        : `Add ${tab === 'swarm' ? 'a video or image' : 'a video'} to the ${current.label.toLowerCase()}`
                }
            >
                <VideoForm
                    key={editing?.id ?? `new-${tab}`}
                    list={tab}
                    video={editing}
                    categories={categories}
                    maxUploadKb={maxUploadKb}
                    maxImageKb={maxImageKb}
                    maxSeconds={maxSeconds}
                    maxDescription={maxDescription}
                    onDone={() => setFormOpen(false)}
                />
            </FormModal>

            <div className="flex items-center justify-between gap-4">
                <h1 className="text-2xl font-bold text-white">Home videos</h1>
                <AddAction
                    label={`Add ${tab === 'swarm' ? 'a video or image' : 'a video'} to the ${current.label.toLowerCase()}`}
                    onClick={() => {
                        setEditing(null);
                        setFormOpen(true);
                    }}
                />
            </div>

            <div className="flex flex-wrap items-center gap-3">
                {TABS.map((t) => (
                    <button
                        key={t.key}
                        type="button"
                        onClick={() => setTab(t.key)}
                        aria-pressed={tab === t.key}
                        className={`rounded-full px-5 py-2 text-sm ${
                            tab === t.key
                                ? 'font-bold text-white'
                                : 'font-medium text-zinc-400'
                        }`}
                    >
                        {t.label} ({lists[t.key].length})
                    </button>
                ))}
            </div>
            <p className="text-sm text-zinc-400">
                {current.hint} Any number of videos. While the list is empty,
                the home page uses its built-in clips.
            </p>

            <div className="relative overflow-x-auto rounded-xl border border-violet-500/15 bg-[#060c1a]/80 backdrop-blur-sm">
                <table className="min-w-full">
                    <thead>
                        <tr className="border-b border-violet-500/10 bg-violet-500/5">
                            <th className={TH}>Order</th>
                            <th className={TH}>Preview</th>
                            <th className={TH}>Title</th>
                            <th className={TH}>Status</th>
                            <th className={TH}>Active</th>
                            <th className={`${TH} text-right`}>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {videos.length === 0 ? (
                            <tr>
                                <td
                                    colSpan={6}
                                    className="px-6 py-16 text-center"
                                >
                                    <p className="text-sm text-zinc-500">
                                        No videos yet
                                    </p>
                                </td>
                            </tr>
                        ) : (
                            videos.map((video, index) => (
                                <tr
                                    key={video.id}
                                    className="border-b border-white/4 last:border-0 hover:bg-violet-500/5"
                                >
                                    <td className="px-4 py-3 whitespace-nowrap">
                                        <div className="inline-flex items-center gap-1">
                                            <button
                                                type="button"
                                                data-icon
                                                aria-label="Move up"
                                                title="Move up"
                                                disabled={index === 0}
                                                onClick={() =>
                                                    move(video, 'up')
                                                }
                                                className="inline-flex h-8 w-8 items-center justify-center rounded-full px-0 py-0 disabled:opacity-30"
                                            >
                                                <ArrowUp className="h-4 w-4" />
                                            </button>
                                            <button
                                                type="button"
                                                data-icon
                                                aria-label="Move down"
                                                title="Move down"
                                                disabled={
                                                    index === videos.length - 1
                                                }
                                                onClick={() =>
                                                    move(video, 'down')
                                                }
                                                className="inline-flex h-8 w-8 items-center justify-center rounded-full px-0 py-0 disabled:opacity-30"
                                            >
                                                <ArrowDown className="h-4 w-4" />
                                            </button>
                                        </div>
                                    </td>
                                    <td className="px-4 py-3">
                                        {video.poster ? (
                                            <img
                                                src={video.poster}
                                                alt=""
                                                loading="lazy"
                                                decoding="async"
                                                className="h-9 w-16 overflow-hidden rounded-lg border border-white/10 bg-zinc-800/50 object-cover"
                                            />
                                        ) : (
                                            <div className="flex h-9 w-16 items-center justify-center rounded-lg border border-white/5 bg-zinc-800/50 text-zinc-600">
                                                <Film className="h-5 w-5" />
                                            </div>
                                        )}
                                    </td>
                                    <td className="px-4 py-3">
                                        <p className="text-sm font-medium text-white">
                                            {video.title}
                                        </p>
                                        {video.description && (
                                            <p
                                                title={video.description}
                                                className="max-w-md text-xs text-zinc-400"
                                            >
                                                {preview(video.description)}
                                            </p>
                                        )}
                                        {tab === 'swarm' && (
                                            <p className="text-xs text-zinc-400">
                                                {video.kind === 'image'
                                                    ? 'Image'
                                                    : 'Video'}{' '}
                                                ·{' '}
                                                {video.category ??
                                                    'No category (not shown)'}
                                            </p>
                                        )}
                                        <p className="font-mono text-[11px] text-zinc-500">
                                            {[
                                                video.width && video.height
                                                    ? `${video.width}×${video.height}`
                                                    : null,
                                                video.duration
                                                    ? `${Math.round(video.duration)} s`
                                                    : null,
                                                formatSize(video.size_bytes),
                                            ]
                                                .filter(Boolean)
                                                .join(' · ')}
                                        </p>
                                        {video.status === 'failed' &&
                                            video.error && (
                                                <p className="mt-1 max-w-md text-xs text-red-400">
                                                    {video.error}
                                                </p>
                                            )}
                                    </td>
                                    <td className="px-4 py-3 whitespace-nowrap">
                                        <StatusChip video={video} />
                                    </td>
                                    <td className="px-4 py-3">
                                        <input
                                            type="checkbox"
                                            role="switch"
                                            aria-label={`Show ${video.title} on the home page`}
                                            checked={video.is_active}
                                            onChange={() => toggleActive(video)}
                                        />
                                    </td>
                                    <td className="px-4 py-3 text-right whitespace-nowrap">
                                        <EditAction
                                            onClick={() => {
                                                setEditing(video);
                                                setFormOpen(true);
                                            }}
                                        />
                                        <DeleteAction
                                            onClick={() => setDeleting(video)}
                                        />
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>
            <p className="flex items-center gap-2 text-xs text-zinc-500">
                <Info className="h-3 w-3" /> A video plays on the home page only
                when it is Ready and Active, in the order shown here.
            </p>
        </div>
    );
}

HomeVideosIndex.layout = (page: ReactNode) => (
    <AdminLayout title="Home videos">{page}</AdminLayout>
);
