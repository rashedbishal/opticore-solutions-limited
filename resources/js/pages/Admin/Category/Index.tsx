import type { ReactNode } from 'react';
import { Link, router, useForm } from '@inertiajs/react';
import { FolderTree } from 'lucide-react';
import { useState } from 'react';
import { CmsDeleteDialog } from '@/components/Admin/CmsDeleteDialog';
import ExpandingSearch from '@/components/Admin/ExpandingSearch';
import FormModal from '@/components/Admin/FormModal';
import NoMatch from '@/components/Admin/NoMatch';
import {
    AddAction,
    DeleteAction,
    EditAction,
} from '@/components/Admin/RowActions';
import AdminLayout from '@/components/Layout/AdminLayout';
import adminRoutes from '@/routes/admin';
import { CategoryForm } from './Create';

interface Category {
    id: number;
    slug: string;
    label: string;
    description: string | null;
    sort_order: number;
    is_active: boolean;
}

interface PaginationLink {
    url: string | null;
    label: string;
    active: boolean;
}

interface Props {
    homeButtons?: number;
    search?: string;
    categories: {
        data: Category[];
        links: PaginationLink[];
    };
}

function decodePaginationLabel(label: string): string {
    return label.replace(/&laquo;/g, '«').replace(/&raquo;/g, '»');
}

export default function CategoryIndex({
    categories,
    homeButtons = 0,
    search = '',
}: Props) {
    const [formOpen, setFormOpen] = useState(false);
    // (changes when the empty result's "Clear search" is used, so the search box starts again empty)
    const [searchBox, setSearchBox] = useState(0);
    const { delete: destroy } = useForm();
    const [deleteTarget, setDeleteTarget] = useState<(() => void) | null>(null);
    const [deleteName, setDeleteName] = useState('');
    const requestDelete = (action: () => void, name = '') => {
        setDeleteName(name);
        setDeleteTarget(() => action);
    };
    const clearSearch = () => {
        setSearchBox((n) => n + 1);
        router.get(
            adminRoutes.categories.index.url(),
            {},
            { preserveScroll: true, replace: true },
        );
    };
    const confirmDelete = () => {
        deleteTarget?.();
        setDeleteTarget(null);
    };
    const cancelDelete = () => setDeleteTarget(null);

    const handleDelete = (id: number) => {
        requestDelete(
            () => {
                destroy(adminRoutes.categories.destroy.url(id));
            },
            categories.data.find((item) => item.id === id)?.label,
        );
    };

    const hasPagination =
        categories.links.filter((link) => link.url !== null).length > 2;

    return (
        <div className="space-y-6">
            <CmsDeleteDialog
                open={deleteTarget !== null}
                name={deleteName}
                onConfirm={confirmDelete}
                onCancel={cancelDelete}
            />
            <FormModal
                open={formOpen}
                onClose={() => setFormOpen(false)}
                title="Add Category"
                width="max-w-2xl"
            >
                <CategoryForm onDone={() => setFormOpen(false)} />
            </FormModal>
            <div className="flex items-center justify-between gap-4">
                <h1 className="text-2xl font-bold text-white">Categories</h1>
                <div className="flex items-center gap-2">
                    <ExpandingSearch
                        key={searchBox}
                        url={adminRoutes.categories.index.url()}
                        value={search}
                        label="Search categories"
                        placeholder="Search by name or slug"
                    />
                    <AddAction
                        onClick={() => setFormOpen(true)}
                        label="Add Category"
                    />
                </div>
            </div>

            {homeButtons > 9 && (
                <p
                    role="status"
                    className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-500"
                >
                    {homeButtons} active categories have an icon, so the home
                    page shows {homeButtons} service buttons. With more than 9
                    the arc of buttons runs round the sides of the ring.
                </p>
            )}

            <div className="relative overflow-x-auto rounded-xl border border-violet-500/15 bg-[#060c1a]/80 backdrop-blur-sm">
                <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-violet-500/40 to-transparent" />
                <table className="min-w-full">
                    <thead>
                        <tr className="border-b border-violet-500/10 bg-violet-500/5">
                            <th className="px-6 py-3 text-left font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/60 uppercase">
                                Category
                            </th>
                            <th className="px-6 py-3 text-left font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/60 uppercase">
                                Slug
                            </th>
                            <th className="px-6 py-3 text-left font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/60 uppercase">
                                Sort
                            </th>
                            <th className="px-6 py-3 text-left font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/60 uppercase">
                                Marketing Page
                            </th>
                            <th className="px-6 py-3 text-right font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/60 uppercase">
                                Actions
                            </th>
                        </tr>
                    </thead>
                    <tbody>
                        {categories.data.map((category) => (
                            <tr
                                key={category.id}
                                className="border-b border-white/4 transition-colors last:border-0 hover:bg-violet-500/5"
                            >
                                <td className="max-w-xl px-6 py-2">
                                    <div className="flex items-center gap-3">
                                        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-violet-500/15 text-violet-300">
                                            <FolderTree className="h-3.5 w-3.5" />
                                        </div>
                                        <div className="min-w-0">
                                            <p className="truncate text-sm font-medium text-white">
                                                {category.label}
                                            </p>
                                            {category.description && (
                                                <p
                                                    data-card-hide
                                                    className="line-clamp-1 text-sm leading-5 text-zinc-500"
                                                >
                                                    {category.description}
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                </td>
                                <td className="px-6 py-2 text-sm whitespace-nowrap text-zinc-400">
                                    {category.slug}
                                </td>
                                <td className="px-6 py-2 text-sm whitespace-nowrap text-zinc-400">
                                    {category.sort_order}
                                </td>
                                <td className="px-6 py-2 whitespace-nowrap">
                                    <span
                                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono text-[10px] tracking-wide ${
                                            category.is_active
                                                ? 'border-emerald-500/20 bg-emerald-500/10 text-emerald-400'
                                                : 'border-zinc-500/20 bg-zinc-500/10 text-zinc-500'
                                        }`}
                                    >
                                        {category.is_active
                                            ? 'Active'
                                            : 'Hidden'}
                                    </span>
                                </td>
                                <td className="px-6 py-2 text-right text-sm whitespace-nowrap">
                                    <EditAction
                                        href={adminRoutes.categories.edit.url(
                                            category.id,
                                        )}
                                    />
                                    <DeleteAction
                                        onClick={() =>
                                            handleDelete(category.id)
                                        }
                                    />
                                </td>
                            </tr>
                        ))}
                        {categories.data.length === 0 && (
                            <tr>
                                <td
                                    colSpan={5}
                                    className="px-6 py-16 text-center"
                                >
                                    {search !== '' ? (
                                        <NoMatch
                                            search={search}
                                            what="categories"
                                            onClear={clearSearch}
                                        />
                                    ) : (
                                        <p className="text-sm text-zinc-500">
                                            No categories found
                                        </p>
                                    )}
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            {hasPagination && (
                <div className="flex flex-wrap items-center justify-center gap-1 pt-2">
                    {categories.links.map((link, index) => {
                        const label = decodePaginationLabel(link.label);

                        if (!link.url) {
                            return (
                                <span
                                    key={index}
                                    className="flex h-9 min-w-9 items-center justify-center rounded-lg px-3 text-sm text-zinc-600"
                                >
                                    {label}
                                </span>
                            );
                        }

                        return (
                            <Link
                                key={index}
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

CategoryIndex.layout = (page: ReactNode) => (
    <AdminLayout title="Categories">{page}</AdminLayout>
);
