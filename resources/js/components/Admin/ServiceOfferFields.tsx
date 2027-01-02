import GlassSelect from '@/cms-glass/GlassSelect';

const INPUT =
    'block w-full rounded-lg border border-white/8 bg-white/4 px-4 py-2.5 text-sm text-white placeholder-white/20 transition-all outline-none focus:border-violet-500/50 focus:bg-violet-500/5 disabled:opacity-40';
const LABEL =
    'mb-1.5 block font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/70 uppercase';

export interface SubCategoryOption {
    id: number;
    name: string;
    category_id: number;
}

export interface OfferValues {
    category_id: number;
    sub_category_id: number | null;
    is_custom: boolean;
    price: string;
    delivery: string;
    /** One feature per line. */
    features_text: string;
}

/**
 * What one service of a sub category offers: which sub category it belongs to, its price, delivery time and features.
 * A service marked Custom has all of it except the price (it is quoted for each client).
 */
export default function ServiceOfferFields({
    subCategories,
    data,
    setData,
    errors,
}: {
    subCategories: SubCategoryOption[];
    data: OfferValues;
    setData: <K extends keyof OfferValues>(
        key: K,
        value: OfferValues[K],
    ) => void;
    errors: Record<string, string | undefined>;
}) {
    const options = subCategories.filter(
        (sub) => sub.category_id === data.category_id,
    );

    return (
        <>
            <div>
                <label className={LABEL}>Sub category</label>
                <GlassSelect
                    aria-label="Sub category"
                    value={data.sub_category_id ?? ''}
                    onChange={(e) =>
                        setData(
                            'sub_category_id',
                            e.target.value === ''
                                ? null
                                : Number(e.target.value),
                        )
                    }
                    className={INPUT}
                >
                    <option value="">
                        {options.length === 0
                            ? 'No sub categories in this category'
                            : 'Choose a sub category'}
                    </option>
                    {options.map((sub) => (
                        <option key={sub.id} value={sub.id}>
                            {sub.name}
                        </option>
                    ))}
                </GlassSelect>
                {errors.sub_category_id && (
                    <p className="mt-1 text-xs text-red-400">
                        {errors.sub_category_id}
                    </p>
                )}
            </div>
            <label className="flex items-center gap-3 text-sm text-zinc-300">
                <input
                    type="checkbox"
                    checked={data.is_custom}
                    onChange={(e) => setData('is_custom', e.target.checked)}
                    className="h-4 w-4 accent-violet-500"
                />
                Custom (no price: it is quoted for each client)
            </label>
            <div className="grid gap-6 sm:grid-cols-2">
                <div>
                    <label className={LABEL}>Price (BDT)</label>
                    <input
                        aria-label="Price in BDT (taka)"
                        type="text"
                        maxLength={50}
                        disabled={data.is_custom}
                        value={data.is_custom ? '' : data.price}
                        onChange={(e) => setData('price', e.target.value)}
                        placeholder={
                            data.is_custom ? 'Custom quote' : 'e.g. 3500 (taka)'
                        }
                        className={INPUT}
                    />
                    {errors.price && (
                        <p className="mt-1 text-xs text-red-400">
                            {errors.price}
                        </p>
                    )}
                </div>
                <div>
                    <label className={LABEL}>Delivery time</label>
                    <input
                        aria-label="Delivery time"
                        type="text"
                        maxLength={50}
                        value={data.delivery}
                        onChange={(e) => setData('delivery', e.target.value)}
                        placeholder="e.g. 3 days"
                        className={INPUT}
                    />
                </div>
            </div>
            <div>
                <label className={LABEL}>Features (one per line)</label>
                <textarea
                    aria-label="Features"
                    value={data.features_text}
                    onChange={(e) => setData('features_text', e.target.value)}
                    rows={4}
                    className={INPUT}
                />
            </div>
        </>
    );
}

/** The features box as the list the server wants. */
export const featuresFrom = (text: string): string[] =>
    text
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);
