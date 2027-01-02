import type { SubCategoryOption } from '@/components/Admin/ServiceOfferFields';
import type { ReactNode } from 'react';
import { Link, useForm, router } from '@inertiajs/react';
import { ListChecks } from 'lucide-react';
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
import { amountOf, formatBdt } from '@/lib/currency';
import adminRoutes from '@/routes/admin';
import { ServiceForm } from './Create';

interface ServiceRow {
    id: string;
    name: string;
    category: string | null;
    sub_category: string | null;
    price: string | null;
    is_custom: boolean;
    is_active: boolean;
    questions: number;
    published_version: number | null;
}

const HEAD =
    'px-6 py-3 text-left font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/60 uppercase';

interface PaginationLink {
    url: string | null;
    label: string;
    active: boolean;
}

function decodePaginationLabel(label: string): string {
    return label.replace(/&laquo;/g, '«').replace(/&raquo;/g, '»');
}

export default function ServiceIndex({
    services: page,
    categories,
    subCategories,
    search = '',
}: {
    search?: string;
    services: { data: ServiceRow[]; links: PaginationLink[] };
    categories: { id: number; label: string }[];
    subCategories: SubCategoryOption[];
}) {
    // (changes when the empty result's "Clear search" is used, so the search box starts again empty)
    const [searchBox, setSearchBox] = useState(0);
    const clearSearch = () => {
        setSearchBox((n) => n + 1);
        router.get(
            adminRoutes.services.index.url(),
            {},
            { preserveScroll: true, replace: true },
        );
    };
    const services = page.data;
    const hasPagination = page.links.filter((l) => l.url !== null).length > 2;
    const [formOpen, setFormOpen] = useState(false);
    const { delete: destroy } = useForm();
    const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

    return (
        <div className="space-y-6">
            <CmsDeleteDialog
                open={deleteTarget !== null}
                name={services.find((s) => s.id === deleteTarget)?.name}
                onConfirm={() => {
                    if (deleteTarget) {
                        destroy(adminRoutes.services.destroy.url(deleteTarget));
                    }

                    setDeleteTarget(null);
                }}
                onCancel={() => setDeleteTarget(null)}
            />
            <FormModal
                open={formOpen}
                onClose={() => setFormOpen(false)}
                title="Add Service"
            >
                <ServiceForm
                    categories={categories}
                    subCategories={subCategories}
                    onDone={() => setFormOpen(false)}
                />
            </FormModal>
            <div className="flex items-center justify-between gap-4">
                <h1 className="text-2xl font-bold text-white">Services</h1>
                <div className="flex items-center gap-2">
                    <ExpandingSearch
                        key={searchBox}
                        url={adminRoutes.services.index.url()}
                        value={search}
                        label="Search services"
                        placeholder="Search by service, category or price"
                    />
                    <AddAction
                        onClick={() => setFormOpen(true)}
                        label="Add Service"
                    />
                </div>
            </div>

            <div className="relative overflow-x-auto rounded-xl border border-violet-500/15 bg-[#060c1a]/80 backdrop-blur-sm">
                <table className="min-w-full">
                    <thead>
                        <tr className="border-b border-violet-500/10 bg-violet-500/5">
                            <th className={HEAD}>Service</th>
                            <th className={HEAD}>Category</th>
                            <th className={HEAD}>Sub category</th>
                            <th className={HEAD}>Price (BDT)</th>
                            <th className={HEAD}>Questions</th>
                            <th className={HEAD}>Published form</th>
                            <th className={HEAD}>Status</th>
                            <th className={`${HEAD} text-right`}>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {services.length === 0 && (
                            <tr>
                                <td
                                    colSpan={8}
                                    className="px-6 py-8 text-center text-sm text-zinc-500"
                                >
                                    {search !== '' ? (
                                        <NoMatch
                                            search={search}
                                            what="services"
                                            onClear={clearSearch}
                                        />
                                    ) : (
                                        'No services yet. Add the first one.'
                                    )}
                                </td>
                            </tr>
                        )}
                        {services.map((service) => (
                            <tr
                                key={service.id}
                                className="border-b border-white/4 last:border-0 hover:bg-violet-500/5"
                            >
                                <td className="px-6 py-2 text-sm font-medium text-white">
                                    <span className="flex items-center gap-3">
                                        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-violet-500/15 text-violet-300">
                                            <ListChecks className="h-3.5 w-3.5" />
                                        </span>
                                        {service.name}
                                    </span>
                                </td>
                                <td className="px-6 py-2 text-sm text-zinc-400">
                                    {service.category ?? '—'}
                                </td>
                                <td className="px-6 py-2 text-sm text-zinc-400">
                                    {service.sub_category ?? '—'}
                                </td>
                                <td className="px-6 py-2 text-sm text-zinc-400">
                                    {service.is_custom
                                        ? 'Custom'
                                        : amountOf(service.price) !== null
                                          ? formatBdt(
                                                amountOf(service.price) ?? 0,
                                            )
                                          : (service.price ?? '—')}
                                </td>
                                <td className="px-6 py-2 text-sm text-zinc-400">
                                    {service.questions}
                                </td>
                                <td className="px-6 py-2 text-sm text-zinc-400">
                                    {service.published_version
                                        ? `Version ${service.published_version}`
                                        : 'Not published'}
                                </td>
                                <td className="px-6 py-2 text-sm">
                                    <span
                                        className={`inline-flex rounded-full border px-2.5 py-0.5 font-mono text-[10px] ${
                                            service.is_active
                                                ? 'border-emerald-500/20 bg-emerald-500/10 text-emerald-400'
                                                : 'border-zinc-500/20 bg-zinc-500/10 text-zinc-500'
                                        }`}
                                    >
                                        {service.is_active
                                            ? 'Active'
                                            : 'Hidden'}
                                    </span>
                                </td>
                                <td className="px-6 py-2 text-right text-sm whitespace-nowrap">
                                    <EditAction
                                        href={adminRoutes.services.edit.url(
                                            service.id,
                                        )}
                                    />
                                    <DeleteAction
                                        onClick={() =>
                                            setDeleteTarget(service.id)
                                        }
                                    />
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {hasPagination && (
                <div className="flex flex-wrap items-center justify-center gap-1 pt-2">
                    {page.links.map((link, i) => {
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

ServiceIndex.layout = (page: ReactNode) => (
    <AdminLayout title="Services">{page}</AdminLayout>
);
