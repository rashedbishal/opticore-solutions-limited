import type { EditablePortfolio } from '@/components/Admin/PortfolioFormModal';
import type { ReactNode } from 'react';
import { Link, useForm } from '@inertiajs/react';
import { Film, Image, PlayCircle } from 'lucide-react';
import { useState } from 'react';
import { CmsDeleteDialog } from '@/components/Admin/CmsDeleteDialog';
import { PortfolioFormModal } from '@/components/Admin/PortfolioFormModal';
import {
    AddAction,
    DeleteAction,
    EditAction,
} from '@/components/Admin/RowActions';
import AdminLayout from '@/components/Layout/AdminLayout';
import adminRoutes from '@/routes/admin';

interface Portfolio {
    id: number;
    title: string;
    alt: string | null;
    category: string;
    sub_category?: {
        id: number;
        name: string;
    } | null;
    media_path: string | null;
    media_type: 'image' | 'video' | 'youtube';
    youtube_video_id: string | null;
}

interface PaginationLink {
    url: string | null;
    label: string;
    active: boolean;
}

interface Props {
    categories: Record<string, string>;
    subCategoriesByCategory: Record<
        string,
        { id: number; name: string; slug: string }[]
    >;
    portfolios: {
        data: Portfolio[];
        links: PaginationLink[];
    };
}

function decodePaginationLabel(label: string): string {
    return label.replace(/&laquo;/g, '«').replace(/&raquo;/g, '»');
}

export default function PortfolioIndex({
    portfolios,
    categories,
    subCategoriesByCategory,
}: Props) {
    // the form is open for a new portfolio (editing === null) or for the one being edited
    const [formOpen, setFormOpen] = useState(false);
    const [editing, setEditing] = useState<EditablePortfolio | null>(null);
    const { delete: destroy } = useForm();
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

    const handleDelete = (id: number) => {
        requestDelete(
            () => {
                destroy(adminRoutes.portfolios.destroy.url(id));
            },
            portfolios.data.find((item) => item.id === id)?.title,
        );
    };

    const hasPagination =
        portfolios.links.filter((l) => l.url !== null).length > 2;

    return (
        <div className="space-y-6">
            <CmsDeleteDialog
                open={deleteTarget !== null}
                name={deleteName}
                onConfirm={confirmDelete}
                onCancel={cancelDelete}
            />
            <div className="flex items-center justify-between">
                <h1 className="text-2xl font-bold text-white">Portfolios</h1>
                <div className="ml-auto flex flex-wrap items-center gap-x-5 gap-y-2">
                    <a
                        href="/admin/portfolio-details"
                        className="text-sm text-cyan-300"
                    >
                        Search details (client, keywords) →
                    </a>
                    <a
                        href="/admin/portfolio-credentials"
                        className="text-sm text-cyan-300"
                    >
                        Who Are We? items →
                    </a>
                    <AddAction
                        onClick={() => {
                            setEditing(null);
                            setFormOpen(true);
                        }}
                        label="Add Portfolio"
                    />
                </div>
                <PortfolioFormModal
                    key={editing?.id ?? 'new'}
                    open={formOpen}
                    portfolio={editing}
                    onClose={() => setFormOpen(false)}
                    categories={categories}
                    subCategoriesByCategory={subCategoriesByCategory}
                />
            </div>

            <div className="relative overflow-x-auto rounded-xl border border-violet-500/15 bg-[#060c1a]/80 backdrop-blur-sm">
                <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-violet-500/40 to-transparent" />
                <table className="min-w-full">
                    <thead>
                        <tr className="border-b border-violet-500/10 bg-violet-500/5">
                            <th className="px-6 py-3 text-left font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/60 uppercase">
                                Preview
                            </th>
                            <th className="px-6 py-3 text-left font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/60 uppercase">
                                Title
                            </th>
                            <th className="px-6 py-3 text-left font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/60 uppercase">
                                Category
                            </th>
                            <th className="px-6 py-3 text-left font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/60 uppercase">
                                Type
                            </th>
                            <th className="px-6 py-3 text-right font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/60 uppercase">
                                Actions
                            </th>
                        </tr>
                    </thead>
                    <tbody>
                        {portfolios.data.map((portfolio) => (
                            <tr
                                key={portfolio.id}
                                className="border-b border-white/4 transition-colors last:border-0 hover:bg-violet-500/5"
                            >
                                <td className="px-6 py-2 whitespace-nowrap">
                                    {portfolio.media_type === 'youtube' &&
                                    portfolio.youtube_video_id ? (
                                        <img
                                            src={`https://img.youtube.com/vi/${portfolio.youtube_video_id}/mqdefault.jpg`}
                                            alt={portfolio.title}
                                            loading="lazy"
                                            width={40}
                                            height={40}
                                            className="h-10 w-10 rounded border border-white/10 object-cover"
                                        />
                                    ) : portfolio.media_path ? (
                                        portfolio.media_type === 'video' ? (
                                            <video
                                                src={portfolio.media_path}
                                                muted
                                                preload="metadata"
                                                className="h-10 w-10 rounded border border-white/10 object-cover"
                                            />
                                        ) : (
                                            <img
                                                src={portfolio.media_path}
                                                alt={portfolio.title}
                                                loading="lazy"
                                                decoding="async"
                                                width={40}
                                                height={40}
                                                className="h-10 w-10 rounded border border-white/10 object-cover"
                                            />
                                        )
                                    ) : (
                                        <div className="flex h-10 w-10 items-center justify-center rounded bg-zinc-800 text-zinc-600">
                                            <Image className="h-4 w-4" />
                                        </div>
                                    )}
                                </td>
                                <td className="px-6 py-2 text-sm whitespace-nowrap text-white">
                                    {portfolio.title}
                                </td>
                                <td className="px-6 py-2 text-sm whitespace-nowrap text-zinc-400 capitalize">
                                    {portfolio.sub_category
                                        ? portfolio.sub_category.name
                                        : portfolio.category.replace(/-/g, ' ')}
                                </td>
                                <td className="px-6 py-2 whitespace-nowrap">
                                    <span
                                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] tracking-wide ${
                                            portfolio.media_type === 'youtube'
                                                ? 'border-red-500/20 bg-red-500/10 text-red-400'
                                                : portfolio.media_type ===
                                                    'video'
                                                  ? 'border-cyan-500/20 bg-cyan-500/10 text-cyan-400'
                                                  : 'border-violet-500/20 bg-violet-500/10 text-violet-400'
                                        }`}
                                    >
                                        {portfolio.media_type === 'youtube' ? (
                                            <>
                                                <PlayCircle className="h-3 w-3" />{' '}
                                                YouTube
                                            </>
                                        ) : portfolio.media_type === 'video' ? (
                                            <>
                                                <Film className="h-3 w-3" />{' '}
                                                Video
                                            </>
                                        ) : (
                                            <>
                                                <Image className="h-3 w-3" />{' '}
                                                Image
                                            </>
                                        )}
                                    </span>
                                </td>
                                <td className="px-6 py-2 text-right text-sm whitespace-nowrap">
                                    <EditAction
                                        onClick={() => {
                                            setEditing({
                                                id: portfolio.id,
                                                title: portfolio.title,
                                                category: portfolio.category,
                                                sub_category_id:
                                                    portfolio.sub_category
                                                        ?.id ?? null,
                                                alt: portfolio.alt,
                                                media_path:
                                                    portfolio.media_path,
                                                media_type:
                                                    portfolio.media_type,
                                                youtube_video_id:
                                                    portfolio.youtube_video_id,
                                            });
                                            setFormOpen(true);
                                        }}
                                    />
                                    <DeleteAction
                                        onClick={() =>
                                            handleDelete(portfolio.id)
                                        }
                                    />
                                </td>
                            </tr>
                        ))}
                        {portfolios.data.length === 0 && (
                            <tr>
                                <td
                                    colSpan={5}
                                    className="px-6 py-16 text-center"
                                >
                                    <p className="text-sm text-zinc-500">
                                        No records found
                                    </p>
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            {hasPagination && (
                <div className="flex flex-wrap items-center justify-center gap-1 pt-2">
                    {portfolios.links.map((link, i) => {
                        const label = decodePaginationLabel(link.label);

                        if (!link.url) {
                            return (
                                <span
                                    key={i}
                                    className="flex h-9 min-w-9 items-center justify-center rounded-lg px-3 text-sm text-zinc-600"
                                >
                                    {label}
                                </span>
                            );
                        }

                        return (
                            <Link
                                key={i}
                                href={link.url}
                                className={`flex h-9 min-w-9 items-center justify-center rounded-lg px-3 text-sm font-medium transition-colors ${
                                    link.active
                                        ? 'border border-violet-500/30 bg-violet-500/10 text-violet-300'
                                        : 'border border-white/8 bg-white/4 text-zinc-400 hover:bg-white/8'
                                }`}
                            >
                                {label}
                            </Link>
                        );
                    })}
                </div>
            )}
        </div>
    );
}

PortfolioIndex.layout = (page: ReactNode) => (
    <AdminLayout title="Manage Portfolios">{page}</AdminLayout>
);
