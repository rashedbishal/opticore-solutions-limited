import type { ReactNode } from 'react';
import { useForm } from '@inertiajs/react';
import GlassSelect from '@/cms-glass/GlassSelect';
import AdminLayout from '@/components/Layout/AdminLayout';

interface Rule {
    category_id: number | null;
    name: string;
    items: string;
    authority: string;
    own: boolean;
}

const FIELD =
    'mt-1 block w-full rounded-lg border border-white/8 bg-[#060c1a] px-3 py-2 text-sm text-white';

function Editor({
    rule,
    authorities,
}: {
    rule: Rule;
    authorities: Record<string, string>;
}) {
    const form = useForm({
        category_id: rule.category_id,
        items: rule.items,
        authority: rule.authority,
    });

    return (
        <form
            onSubmit={(e) => {
                e.preventDefault();
                form.put('/admin/projects/closure-rules', {
                    preserveScroll: true,
                });
            }}
            className="space-y-3 rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-5 text-sm text-zinc-300"
        >
            <h2 className="text-lg font-bold text-white">{rule.name}</h2>
            <label className="block">
                Checklist, one item per line
                {rule.category_id !== null &&
                    !rule.own &&
                    ' (empty: uses the general list)'}
                <textarea
                    rows={3}
                    value={form.data.items}
                    onChange={(e) => form.setData('items', e.target.value)}
                    className={FIELD}
                />
            </label>
            <label className="block">
                Who closes it
                <GlassSelect
                    value={form.data.authority}
                    onChange={(e) => form.setData('authority', e.target.value)}
                    className={FIELD}
                >
                    {Object.entries(authorities).map(([value, label]) => (
                        <option key={value} value={value}>
                            {label}
                        </option>
                    ))}
                </GlassSelect>
            </label>
            <button
                type="submit"
                disabled={form.processing}
                className="rounded-lg border border-white/10 px-3 py-1.5"
            >
                Save
            </button>
        </form>
    );
}

export default function ClosureRules({
    rules,
    authorities,
}: {
    rules: Rule[];
    authorities: Record<string, string>;
}) {
    return (
        <div className="mx-auto max-w-3xl space-y-5">
            {rules.map((rule) => (
                <Editor
                    key={rule.category_id ?? 'all'}
                    rule={rule}
                    authorities={authorities}
                />
            ))}
        </div>
    );
}

ClosureRules.layout = (page: ReactNode) => (
    <AdminLayout title="Project closure">{page}</AdminLayout>
);
