import type { ReactNode } from 'react';
import { Link, useForm } from '@inertiajs/react';
import { HelpCircle } from 'lucide-react';
import { useState } from 'react';
import { CmsDeleteDialog } from '@/components/Admin/CmsDeleteDialog';
import FormModal from '@/components/Admin/FormModal';
import {
    AddAction,
    DeleteAction,
    EditAction,
} from '@/components/Admin/RowActions';
import AdminLayout from '@/components/Layout/AdminLayout';
import adminRoutes from '@/routes/admin';
import { FaqForm } from './Create';

interface Faq {
    id: number;
    question: string;
    answer: string;
    sort_order: number;
    is_active: boolean;
}

interface PaginationLink {
    url: string | null;
    label: string;
    active: boolean;
}

interface Props {
    faqs: {
        data: Faq[];
        links: PaginationLink[];
    };
}

function decodePaginationLabel(label: string): string {
    return label.replace(/&laquo;/g, '«').replace(/&raquo;/g, '»');
}

export default function FaqIndex({ faqs }: Props) {
    const [formOpen, setFormOpen] = useState(false);
    const [editing, setEditing] = useState<Faq | null>(null);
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
                destroy(adminRoutes.faqs.destroy.url(id));
            },
            faqs.data.find((item) => item.id === id)?.question,
        );
    };

    const hasPagination =
        faqs.links.filter((link) => link.url !== null).length > 2;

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
                title={editing ? 'Edit FAQ' : 'Add FAQ'}
            >
                <FaqForm
                    key={editing?.id ?? 'new'}
                    faq={editing ?? undefined}
                    onDone={() => setFormOpen(false)}
                />
            </FormModal>
            <div className="flex items-center justify-between gap-4">
                <h1 className="text-2xl font-bold text-white">FAQs</h1>
                <AddAction
                    onClick={() => {
                        setEditing(null);
                        setFormOpen(true);
                    }}
                    label="Add FAQ"
                />
            </div>

            <div className="relative overflow-x-auto rounded-xl border border-violet-500/15 bg-[#060c1a]/80 backdrop-blur-sm">
                <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-violet-500/40 to-transparent" />
                <table className="min-w-full">
                    <thead>
                        <tr className="border-b border-violet-500/10 bg-violet-500/5">
                            <th className="px-6 py-3 text-left font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/60 uppercase">
                                Question
                            </th>
                            <th className="px-6 py-3 text-left font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/60 uppercase">
                                Sort
                            </th>
                            <th className="px-6 py-3 text-left font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/60 uppercase">
                                Status
                            </th>
                            <th className="px-6 py-3 text-right font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/60 uppercase">
                                Actions
                            </th>
                        </tr>
                    </thead>
                    <tbody>
                        {faqs.data.map((faq) => (
                            <tr
                                key={faq.id}
                                className="border-b border-white/4 transition-colors last:border-0 hover:bg-violet-500/5"
                            >
                                <td className="max-w-xl px-6 py-2">
                                    <div className="flex items-center gap-3">
                                        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-violet-500/15 text-violet-300">
                                            <HelpCircle className="h-3.5 w-3.5" />
                                        </div>
                                        <div className="min-w-0">
                                            <p className="truncate text-sm font-medium text-white">
                                                {faq.question}
                                            </p>
                                            <p className="line-clamp-1 text-sm leading-5 text-zinc-500">
                                                {faq.answer}
                                            </p>
                                        </div>
                                    </div>
                                </td>
                                <td className="px-6 py-2 text-sm whitespace-nowrap text-zinc-400">
                                    {faq.sort_order}
                                </td>
                                <td className="px-6 py-2 whitespace-nowrap">
                                    <span
                                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono text-[10px] tracking-wide ${
                                            faq.is_active
                                                ? 'border-emerald-500/20 bg-emerald-500/10 text-emerald-400'
                                                : 'border-zinc-500/20 bg-zinc-500/10 text-zinc-500'
                                        }`}
                                    >
                                        {faq.is_active ? 'Active' : 'Hidden'}
                                    </span>
                                </td>
                                <td className="px-6 py-2 text-right text-sm whitespace-nowrap">
                                    <EditAction
                                        onClick={() => {
                                            setEditing(faq);
                                            setFormOpen(true);
                                        }}
                                    />
                                    <DeleteAction
                                        onClick={() => handleDelete(faq.id)}
                                    />
                                </td>
                            </tr>
                        ))}
                        {faqs.data.length === 0 && (
                            <tr>
                                <td
                                    colSpan={4}
                                    className="px-6 py-16 text-center"
                                >
                                    <p className="text-sm text-zinc-500">
                                        No FAQs found
                                    </p>
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            {hasPagination && (
                <div className="flex flex-wrap items-center justify-center gap-1 pt-2">
                    {faqs.links.map((link, index) => {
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

FaqIndex.layout = (page: ReactNode) => (
    <AdminLayout title="FAQs">{page}</AdminLayout>
);
