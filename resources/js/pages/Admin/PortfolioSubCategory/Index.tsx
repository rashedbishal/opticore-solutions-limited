import type { ReactNode } from 'react';
import { Link, useForm, router } from '@inertiajs/react';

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
import { PortfolioSubCategoryForm } from './Create';

interface SubCategory {
    id: number;
    category_slug: string;
    category_label: string;
    name: string;
    slug: string;
    description: string | null;
    image: string | null;
    sort_order: number;
    portfolios_count: number;
}

interface PaginationLink {
    url: string | null;
    label: string;
    active: boolean;
}

interface Props {
    search?: string;
    categories: Record<string, string>;
    subCategories: {
        data: SubCategory[];
        links: PaginationLink[];
    };
}

function decodePaginationLabel(label: string): string {
    return label.replace(/&laquo;/g, '«').replace(/&raquo;/g, '»');
}

export default function PortfolioSubCategoryIndex({
    subCategories,
    categories,
    search = '',
}: Props) {
    // (changes when the empty result's "Clear search" is used, so the search box starts again empty)
    const [searchBox, setSearchBox] = useState(0);
    const clearSearch = () => {
        setSearchBox((n) => n + 1);
        router.get(
            adminRoutes.subCategories.index.url(),
            {},
            { preserveScroll: true, replace: true },
        );
    };
    const [formOpen, setFormOpen] = useState(false);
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

    const handleDelete = (slug: string) => {
        requestDelete(
            () => {
                destroy(adminRoutes.subCategories.destroy.url(slug));
            },
            subCategories.data.find((item) => item.slug === slug)?.name,
        );
    };

    const hasPagination =
        subCategories.links.filter((l) => l.url !== null).length > 2;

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
                title="Add Sub-Category"
                width="max-w-2xl"
            >
                <PortfolioSubCategoryForm
                    categories={categories}
                    onDone={() => setFormOpen(false)}
                />
            </FormModal>
            <div className="flex items-center justify-between">
                <h1 className="text-2xl font-bold text-white">
                    Sub Categories
                </h1>
                <div className="flex items-center gap-2">
                    <ExpandingSearch
                        key={searchBox}
                        url={adminRoutes.subCategories.index.url()}
                        value={search}
                        label="Search sub categories"
                        placeholder="Search by name, category or slug"
                    />
                    <AddAction
                        onClick={() => setFormOpen(true)}
                        label="Add Sub-Category"
                    />
                </div>
            </div>

            <div className="relative overflow-x-auto rounded-xl border border-violet-500/15 bg-[#060c1a]/80 backdrop-blur-sm">
                <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-violet-500/40 to-transparent" />
                <table className="min-w-full">
                    <thead>
                        <tr className="border-b border-violet-500/10 bg-violet-500/5">
                            <th className="px-6 py-3 text-left font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/60 uppercase">
                                Name
                            </th>
                            <th className="px-6 py-3 text-left font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/60 uppercase">
                                Category
                            </th>
                            <th className="px-6 py-3 text-left font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/60 uppercase">
                                Slug
                            </th>
                            <th className="px-6 py-3 text-left font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/60 uppercase">
                                Order
                            </th>
                            <th className="px-6 py-3 text-left font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/60 uppercase">
                                Items
                            </th>
                            <th className="px-6 py-3 text-right font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/60 uppercase">
                                Actions
                            </th>
                        </tr>
                    </thead>
                    <tbody>
                        {subCategories.data.map((sub) => (
                            <tr
                                key={sub.id}
                                className="border-b border-white/4 transition-colors last:border-0 hover:bg-violet-500/5"
                            >
                                <td className="px-6 py-4 text-sm font-medium whitespace-nowrap text-white">
                                    {sub.name}
                                </td>
                                <td className="px-6 py-4 whitespace-nowrap">
                                    <span className="inline-flex items-center rounded-full border border-violet-500/20 bg-violet-500/10 px-2.5 py-0.5 font-mono text-[10px] tracking-wide text-violet-400">
                                        {sub.category_label}
                                    </span>
                                </td>
                                <td className="px-6 py-4 font-mono text-xs whitespace-nowrap text-zinc-400">
                                    {sub.slug}
                                </td>
                                <td className="px-6 py-4 text-sm whitespace-nowrap text-zinc-400">
                                    {sub.sort_order}
                                </td>
                                <td className="px-6 py-4 whitespace-nowrap">
                                    <span className="text-sm text-zinc-400">
                                        {sub.portfolios_count} works
                                    </span>
                                </td>
                                <td className="px-6 py-4 text-right text-sm whitespace-nowrap">
                                    <EditAction
                                        href={adminRoutes.subCategories.edit.url(
                                            sub.slug,
                                        )}
                                    />
                                    <DeleteAction
                                        onClick={() => handleDelete(sub.slug)}
                                        disabled={sub.portfolios_count > 0}
                                        hint={
                                            sub.portfolios_count > 0
                                                ? 'Cannot delete while portfolios are assigned'
                                                : undefined
                                        }
                                    />
                                </td>
                            </tr>
                        ))}
                        {subCategories.data.length === 0 && (
                            <tr>
                                <td
                                    colSpan={6}
                                    className="px-6 py-16 text-center"
                                >
                                    {search !== '' ? (
                                        <NoMatch
                                            search={search}
                                            what="sub categories"
                                            onClear={clearSearch}
                                        />
                                    ) : (
                                        <p className="text-sm text-zinc-500">
                                            No records found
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
                    {subCategories.links.map((link, i) => {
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

PortfolioSubCategoryIndex.layout = (page: ReactNode) => (
    <AdminLayout title="Sub Categories">{page}</AdminLayout>
);
