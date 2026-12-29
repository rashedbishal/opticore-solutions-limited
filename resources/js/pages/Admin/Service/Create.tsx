import type { SubCategoryOption } from '@/components/Admin/ServiceOfferFields';
import type { FormEventHandler, ReactNode } from 'react';
import { useForm } from '@inertiajs/react';

import GlassSelect from '@/cms-glass/GlassSelect';
import { CancelAction, SaveAction } from '@/components/Admin/RowActions';
import ServiceOfferFields, {
    featuresFrom,
} from '@/components/Admin/ServiceOfferFields';
import AdminLayout from '@/components/Layout/AdminLayout';
import adminRoutes from '@/routes/admin';

const INPUT =
    'block w-full rounded-lg border border-white/8 bg-white/4 px-4 py-2.5 text-sm text-white placeholder-white/20 transition-all outline-none focus:border-violet-500/50 focus:bg-violet-500/5';
const LABEL =
    'mb-1.5 block font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/70 uppercase';

export function ServiceForm({
    categories,
    subCategories = [],
    onDone,
}: {
    categories: { id: number; label: string }[];
    subCategories?: SubCategoryOption[];
    onDone?: () => void;
}) {
    const firstCategory = categories[0]?.id ?? 0;
    const { data, setData, post, processing, errors, transform } = useForm({
        category_id: firstCategory,
        sub_category_id: (subCategories.find(
            (sub) => sub.category_id === firstCategory,
        )?.id ?? null) as number | null,
        name: '',
        description: '',
        is_active: true,
        is_custom: false,
        price: '',
        delivery: '',
        features_text: '',
    });

    transform(({ features_text, ...rest }) => ({
        ...rest,
        features: featuresFrom(features_text),
    }));

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        post(adminRoutes.services.store.url(), {
            onSuccess: () => onDone?.(),
        });
    };

    return (
        <form
            onSubmit={submit}
            className={onDone ? 'space-y-6' : 'mx-auto max-w-3xl space-y-6'}
        >
            {!onDone && (
                <h1 className="text-2xl font-bold text-white">Add Service</h1>
            )}

            <div
                className={`grid gap-6 ${onDone ? '' : 'rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-8'}`}
            >
                <div>
                    <label className={LABEL}>Category</label>
                    <GlassSelect
                        aria-label="Category"
                        value={data.category_id}
                        onChange={(e) => {
                            const id = Number(e.target.value);
                            setData({
                                ...data,
                                category_id: id,
                                sub_category_id:
                                    subCategories.find(
                                        (sub) => sub.category_id === id,
                                    )?.id ?? null,
                            });
                        }}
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
                <ServiceOfferFields
                    subCategories={subCategories}
                    data={data}
                    setData={(key, value) => setData(key, value as never)}
                    errors={errors as Record<string, string | undefined>}
                />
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
            <div className="flex flex-wrap items-center justify-end gap-3">
                {onDone ? (
                    <CancelAction onClick={onDone} label="Cancel" />
                ) : (
                    <CancelAction
                        href={adminRoutes.services.index.url()}
                        label="Cancel"
                    />
                )}
                <SaveAction
                    label="Create and add questions"
                    disabled={processing}
                    processing={processing}
                />
            </div>
        </form>
    );
}

export default function ServiceCreate({
    categories,
    subCategories,
}: {
    categories: { id: number; label: string }[];
    subCategories: SubCategoryOption[];
}) {
    return (
        <ServiceForm categories={categories} subCategories={subCategories} />
    );
}

ServiceCreate.layout = (page: ReactNode) => (
    <AdminLayout title="Add Service">{page}</AdminLayout>
);
