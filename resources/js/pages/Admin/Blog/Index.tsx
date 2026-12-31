import type { BlogData } from './Edit';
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
import { BlogForm } from './Edit';

interface PaginationLink {
    url: string | null;
    label: string;
    active: boolean;
}

interface Props {
    search?: string;
    categories: string[];
    blogs: {
        data: BlogData[];
        links: PaginationLink[];
    };
}

function decodePaginationLabel(label: string): string {
    return label.replace(/&laquo;/g, '«').replace(/&raquo;/g, '»');
}

export default function BlogIndex({ blogs, categories, search = '' }: Props) {
    // (changes when the empty result's "Clear search" is used, so the search box starts again empty)
    const [searchBox, setSearchBox] = useState(0);
    const clearSearch = () => {
        setSearchBox((n) => n + 1);
        router.get(
            adminRoutes.blogs.index.url(),
            {},
            { preserveScroll: true, replace: true },
        );
    };
    const [formOpen, setFormOpen] = useState(false);
    const [editing, setEditing] = useState<BlogData | null>(null);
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
                destroy(adminRoutes.blogs.destroy.url(id));
            },
            blogs.data.find((item) => item.id === id)?.title,
        );
    };

    const hasPagination = blogs.links.filter((l) => l.url !== null).length > 2;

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
                width="max-w-4xl"
                title={editing ? 'Edit Blog Post' : 'Add Blog Post'}
            >
                <BlogForm
                    key={editing?.id ?? 'new'}
                    categories={categories}
                    blog={editing ?? undefined}
                    onDone={() => setFormOpen(false)}
                />
            </FormModal>
            <div className="flex items-center justify-between">
                <h1 className="text-2xl font-bold text-white">Blogs</h1>
                <div className="flex items-center gap-2">
                    <ExpandingSearch
                        key={searchBox}
                        url={adminRoutes.blogs.index.url()}
                        value={search}
                        label="Search blogs"
                        placeholder="Search by title, category or author"
                    />
                    <AddAction
                        onClick={() => {
                            setEditing(null);
                            setFormOpen(true);
                        }}
                        label="Add Blog Post"
                    />
                </div>
            </div>

            <div className="relative overflow-x-auto rounded-xl border border-violet-500/15 bg-[#060c1a]/80 backdrop-blur-sm">
                <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-violet-500/40 to-transparent" />
                <table className="w-full min-w-[42rem]">
                    <colgroup>
                        <col className="w-auto" />
                        <col className="w-44" />
                        <col className="w-36" />
                        <col className="w-36" />
                    </colgroup>
                    <thead>
                        <tr className="border-b border-violet-500/10 bg-violet-500/5">
                            <th className="px-6 py-3 text-left font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/60 uppercase">
                                Title
                            </th>
                            <th className="px-6 py-3 text-left font-mono text-[10px] font-medium tracking-[0.18em] whitespace-nowrap text-violet-400/60 uppercase">
                                Category
                            </th>
                            <th className="px-6 py-3 text-left font-mono text-[10px] font-medium tracking-[0.18em] whitespace-nowrap text-violet-400/60 uppercase">
                                Author
                            </th>
                            <th className="px-6 py-3 text-right font-mono text-[10px] font-medium tracking-[0.18em] whitespace-nowrap text-violet-400/60 uppercase">
                                Actions
                            </th>
                        </tr>
                    </thead>
                    <tbody>
                        {blogs.data.map((blog) => (
                            <tr
                                key={blog.id}
                                className="border-b border-white/4 transition-colors last:border-0 hover:bg-violet-500/5"
                            >
                                <td className="max-w-0 px-6 py-4 text-sm text-white">
                                    <p className="truncate">{blog.title}</p>
                                </td>
                                <td className="px-6 py-4 text-sm whitespace-nowrap text-zinc-400">
                                    {blog.category}
                                </td>
                                <td className="px-6 py-4 text-sm whitespace-nowrap text-zinc-400">
                                    {blog.author}
                                </td>
                                <td className="px-6 py-4 text-right text-sm whitespace-nowrap">
                                    <EditAction
                                        onClick={() => {
                                            setEditing(blog);
                                            setFormOpen(true);
                                        }}
                                    />
                                    <DeleteAction
                                        onClick={() => handleDelete(blog.id)}
                                    />
                                </td>
                            </tr>
                        ))}
                        {blogs.data.length === 0 && (
                            <tr>
                                <td
                                    colSpan={4}
                                    className="px-6 py-16 text-center"
                                >
                                    {search !== '' ? (
                                        <NoMatch
                                            search={search}
                                            what="blogs"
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
                    {blogs.links.map((link, i) => {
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

BlogIndex.layout = (page: ReactNode) => (
    <AdminLayout title="Manage Blogs">{page}</AdminLayout>
);
