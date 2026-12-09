import type { ReactNode } from 'react';
import { Link, useForm } from '@inertiajs/react';
import { Edit, ListChecks, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { CmsDeleteDialog } from '@/components/Admin/CmsDeleteDialog';
import AdminLayout from '@/components/Layout/AdminLayout';
import adminRoutes from '@/routes/admin';

interface ServiceRow {
    id: string;
    name: string;
    category: string | null;
    is_active: boolean;
    questions: number;
    published_version: number | null;
}

const HEAD =
    'px-6 py-3 text-left font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/60 uppercase';

export default function ServiceIndex({ services }: { services: ServiceRow[] }) {
    const { delete: destroy } = useForm();
    const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

    return (
        <div className="space-y-6">
            <CmsDeleteDialog
                open={deleteTarget !== null}
                onConfirm={() => {
                    if (deleteTarget) {
                        destroy(adminRoutes.services.destroy.url(deleteTarget));
                    }

                    setDeleteTarget(null);
                }}
                onCancel={() => setDeleteTarget(null)}
            />
            <div className="flex items-center justify-between gap-4">
                <h1 className="text-2xl font-bold text-white">Services</h1>
                <Link
                    href={adminRoutes.services.create.url()}
                    className="flex items-center gap-2 rounded-lg border border-violet-400/30 bg-gradient-to-br from-violet-600 via-violet-500 to-cyan-500 px-4 py-2.5 text-sm font-semibold text-white"
                >
                    <Plus className="h-4 w-4" /> Add Service
                </Link>
            </div>

            <div className="relative overflow-x-auto rounded-xl border border-violet-500/15 bg-[#060c1a]/80 backdrop-blur-sm">
                <table className="min-w-full">
                    <thead>
                        <tr className="border-b border-violet-500/10 bg-violet-500/5">
                            <th className={HEAD}>Service</th>
                            <th className={HEAD}>Category</th>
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
                                    colSpan={6}
                                    className="px-6 py-8 text-center text-sm text-zinc-500"
                                >
                                    No services yet. Add the first one.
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
                                    <Link
                                        href={adminRoutes.services.edit.url(
                                            service.id,
                                        )}
                                        className="mr-4 inline-flex items-center gap-1.5 font-mono text-xs text-cyan-400/70 hover:text-cyan-300"
                                    >
                                        <Edit className="h-4 w-4" /> Edit
                                    </Link>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setDeleteTarget(service.id)
                                        }
                                        className="inline-flex items-center gap-1.5 font-mono text-xs text-red-400/70 hover:text-red-300"
                                    >
                                        <Trash2 className="h-4 w-4" /> Delete
                                    </button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}

ServiceIndex.layout = (page: ReactNode) => (
    <AdminLayout title="Services">{page}</AdminLayout>
);
