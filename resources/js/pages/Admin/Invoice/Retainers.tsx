import type { ReactNode } from 'react';
import { Link, router, useForm } from '@inertiajs/react';
import { QUIET, QUIET_SMALL } from '@/cms-glass/buttons';
import GlassDate from '@/cms-glass/GlassDate';
import GlassSelect from '@/cms-glass/GlassSelect';
import AdminLayout from '@/components/Layout/AdminLayout';

interface Props {
    retainers: {
        id: number;
        label: string;
        company: string;
        amount: string;
        vat_amount: string;
        starts_on: string;
        ends_on: string | null;
        is_active: boolean;
        last_period: string | null;
    }[];
    orders: { id: string; name: string }[];
    templates: { id: number; name: string }[];
}

const FIELD =
    'rounded-lg border border-white/8 bg-[#060c1a] px-3 py-2 text-sm text-white';
const CARD = 'rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-5';

export default function Retainers({ retainers, orders, templates }: Props) {
    const form = useForm({
        service_order_id: '',
        label: '',
        amount: '',
        vat_amount: '',
        project_template_id: '',
        starts_on: new Date().toISOString().slice(0, 10),
        ends_on: '',
    });

    return (
        <div className="mx-auto max-w-4xl space-y-5 text-sm text-zinc-300">
            <Link href="/admin/service-orders" className={QUIET}>
                ← Orders
            </Link>
            <h1 className="text-2xl font-bold text-white">Retainers</h1>

            <form
                onSubmit={(e) => {
                    e.preventDefault();
                    form.post('/admin/retainers', {
                        preserveScroll: true,
                        onSuccess: () => form.reset('label', 'amount'),
                    });
                }}
                className={`${CARD} grid gap-3 sm:grid-cols-2`}
            >
                <h2 className="text-lg font-bold text-white sm:col-span-2">
                    New monthly retainer
                </h2>
                <GlassSelect
                    aria-label="Order"
                    value={form.data.service_order_id}
                    onChange={(e) =>
                        form.setData('service_order_id', e.target.value)
                    }
                    className={`${FIELD} sm:col-span-2`}
                >
                    <option value="">Choose the order…</option>
                    {orders.map((o) => (
                        <option key={o.id} value={o.id}>
                            {o.name}
                        </option>
                    ))}
                </GlassSelect>
                <input
                    aria-label="What it is for"
                    placeholder="What it is for (e.g. Monthly social media)"
                    value={form.data.label}
                    onChange={(e) => form.setData('label', e.target.value)}
                    className={`${FIELD} sm:col-span-2`}
                />
                <input
                    aria-label="Amount each month"
                    type="number"
                    min={0}
                    step="0.01"
                    placeholder="Amount each month"
                    value={form.data.amount}
                    onChange={(e) => form.setData('amount', e.target.value)}
                    className={FIELD}
                />
                <input
                    aria-label="Of which VAT"
                    type="number"
                    min={0}
                    step="0.01"
                    placeholder="Of which VAT (optional)"
                    value={form.data.vat_amount}
                    onChange={(e) => form.setData('vat_amount', e.target.value)}
                    className={FIELD}
                />
                <label>
                    Starts
                    <GlassDate
                        type="date"
                        value={form.data.starts_on}
                        onChange={(e) =>
                            form.setData('starts_on', e.target.value)
                        }
                        className={`${FIELD} ml-2`}
                    />
                </label>
                <label>
                    Ends (optional)
                    <GlassDate
                        type="date"
                        value={form.data.ends_on}
                        onChange={(e) =>
                            form.setData('ends_on', e.target.value)
                        }
                        className={`${FIELD} ml-2`}
                    />
                </label>
                <GlassSelect
                    aria-label="Work template each month"
                    value={form.data.project_template_id}
                    onChange={(e) =>
                        form.setData('project_template_id', e.target.value)
                    }
                    className={`${FIELD} sm:col-span-2`}
                >
                    <option value="">No work template</option>
                    {templates.map((t) => (
                        <option key={t.id} value={t.id}>
                            Each month, add: {t.name}
                        </option>
                    ))}
                </GlassSelect>
                {Object.values(form.errors).map((m) => (
                    <p key={m} className="text-xs text-red-400">
                        {m}
                    </p>
                ))}
                <button
                    type="submit"
                    disabled={
                        form.processing ||
                        !form.data.service_order_id ||
                        !form.data.label ||
                        !form.data.amount
                    }
                    className="rounded-lg border border-white/10 px-3 py-2 disabled:opacity-40 sm:col-span-2"
                >
                    Add retainer
                </button>
            </form>
            <ul className="space-y-2">
                {retainers.map((r) => (
                    <li key={r.id} className={CARD}>
                        <p className="font-bold text-white">
                            {r.label} · {r.company}
                        </p>
                        <p>
                            {r.amount} a month (VAT {r.vat_amount}) · from{' '}
                            {r.starts_on}
                            {r.ends_on && ` to ${r.ends_on}`} · last billed{' '}
                            {r.last_period ?? 'never'}
                        </p>
                        <button
                            type="button"
                            onClick={() =>
                                router.post(
                                    `/admin/retainers/${r.id}/toggle`,
                                    {},
                                    { preserveScroll: true },
                                )
                            }
                            className={`${QUIET_SMALL} mt-1`}
                        >
                            {r.is_active ? 'Stop it' : 'Start it again'}
                        </button>
                    </li>
                ))}
            </ul>
        </div>
    );
}

Retainers.layout = (page: ReactNode) => (
    <AdminLayout title="Retainers">{page}</AdminLayout>
);
