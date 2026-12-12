import type { FormEventHandler, ReactNode } from 'react';
import { Link, useForm } from '@inertiajs/react';
import { Loader2, Save, X } from 'lucide-react';
import GlassSelect from '@/cms-glass/GlassSelect';
import AdminLayout from '@/components/Layout/AdminLayout';
import adminRoutes from '@/routes/admin';

const INPUT =
    'block w-full rounded-lg border border-white/8 bg-white/4 px-4 py-2.5 text-sm text-white placeholder-white/20 transition-all outline-none focus:border-violet-500/50 focus:bg-violet-500/5';
const LABEL =
    'mb-1.5 block font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/70 uppercase';

export default function ServiceCreate({
    categories,
}: {
    categories: { id: number; label: string }[];
}) {
    const { data, setData, post, processing, errors } = useForm({
        category_id: categories[0]?.id ?? 0,
        name: '',
        description: '',
        is_active: true,
    });

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        post(adminRoutes.services.store.url());
    };

    return (
        <form onSubmit={submit} className="mx-auto max-w-3xl space-y-6">
            <div className="grid gap-6 rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-8">
                <div>
                    <label className={LABEL}>Category</label>
                    <GlassSelect
                        aria-label="Category"
                        value={data.category_id}
                        onChange={(e) =>
                            setData('category_id', Number(e.target.value))
                        }
                        className={INPUT}
                    >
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
                <div>
                    <label className={LABEL}>Service name</label>
                    <input
                        aria-label="Service name"
                        type="text"
                        value={data.name}
                        onChange={(e) => setData('name', e.target.value)}
                        placeholder="e.g. Video Editing"
                        className={INPUT}
                    />
                    {(errors.name ||
                        (errors as Record<string, string | undefined>)
                            .slug) && (
                        <p className="mt-1 text-xs text-red-400">
                            {errors.name ??
                                (errors as Record<string, string | undefined>)
                                    .slug}
                        </p>
                    )}
                </div>
                <div>
                    <label className={LABEL}>Description</label>
                    <textarea
                        aria-label="Description"
                        value={data.description}
                        onChange={(e) => setData('description', e.target.value)}
                        rows={4}
                        className={INPUT}
                    />
                </div>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row">
                <button
                    type="submit"
                    disabled={processing}
                    className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-violet-400/30 bg-gradient-to-br from-violet-600 via-violet-500 to-cyan-500 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
                >
                    {processing ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                        <Save className="h-4 w-4" />
                    )}
                    Create and add questions
                </button>
                <Link
                    href={adminRoutes.services.index.url()}
                    className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-white/10 bg-white/[0.04] py-2.5 text-sm text-zinc-300"
                >
                    <X className="h-4 w-4" /> Cancel
                </Link>
            </div>
        </form>
    );
}

ServiceCreate.layout = (page: ReactNode) => (
    <AdminLayout title="Add Service">{page}</AdminLayout>
);
