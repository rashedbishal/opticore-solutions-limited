import type { ReactNode } from 'react';
import { router, useForm } from '@inertiajs/react';
import { useState } from 'react';
import { QUIET_SMALL } from '@/cms-glass/buttons';
import GlassSelect from '@/cms-glass/GlassSelect';
import { SaveAction } from '@/components/Admin/RowActions';
import AdminLayout from '@/components/Layout/AdminLayout';
import { Fold } from '@/components/UI/Fold';
import { askDelete } from '@/lib/ask';
import { ask } from '@/lib/ask';
import adminRoutes from '@/routes/admin';

const INPUT =
    'rounded-lg border border-white/8 bg-white/4 px-3 py-1.5 text-sm text-white outline-none focus:border-violet-500/50';
const CARD = 'rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-4';
const BUTTON =
    'rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-sm text-zinc-200 disabled:opacity-50';

interface Company {
    id: string;
    name: string;
    type: string;
    status: string;
    reason: string | null;
    contact: string | null;
    counselor_id: number | null;
    disabled_features?: string[];
    has_licence?: boolean;
    billing_name?: string | null;
    bin?: string | null;
    billing_email?: string | null;
}

interface Props {
    search: string;
    staff: { id: number; name: string }[];
    companies: Company[];
    features?: { key: string; label: string }[];
    industries?: { id: number; name: string }[];
}

const routes = adminRoutes.companies;

function CompanyRow({
    company,
    staff,
    features,
    others,
}: {
    company: Company;
    staff: Props['staff'];
    features: { key: string; label: string }[];
    others: Company[];
}) {
    const [into, setInto] = useState('');
    const [typed, setTyped] = useState('');
    const off = company.disabled_features ?? [];
    const [reason, setReason] = useState('');
    const [billingName, setBillingName] = useState(company.billing_name ?? '');
    const [billingEmail, setBillingEmail] = useState(
        company.billing_email ?? '',
    );
    const [bin, setBin] = useState(company.bin ?? '');

    return (
        <li className={`${CARD} flex flex-wrap items-center gap-3`}>
            <span className="flex-1">
                <strong className="text-white">{company.name}</strong>{' '}
                <span className="text-xs text-zinc-500">{company.type}</span>
                <span className="block text-xs">{company.contact}</span>
                {company.has_licence && (
                    <a
                        href={`/admin/companies/${company.id}/trade-licence`}
                        className={QUIET_SMALL}
                    >
                        Download trade licence
                    </a>
                )}
                {company.status === 'suspended' && (
                    <span className="block text-xs text-red-400">
                        Suspended: {company.reason}
                    </span>
                )}
            </span>
            <span className="flex w-full flex-wrap items-center gap-2 text-xs">
                Billing contact (also gets invoice emails):
                <input
                    aria-label="Billing contact name"
                    placeholder="Name"
                    value={billingName}
                    onChange={(e) => setBillingName(e.target.value)}
                    className="rounded border border-white/10 bg-transparent px-2 py-1"
                />
                <input
                    aria-label="Billing contact email"
                    type="email"
                    placeholder="Email"
                    value={billingEmail}
                    onChange={(e) => setBillingEmail(e.target.value)}
                    className="rounded border border-white/10 bg-transparent px-2 py-1"
                />
                <input
                    aria-label="Company BIN"
                    inputMode="numeric"
                    maxLength={13}
                    placeholder="BIN (tax invoice)"
                    value={bin}
                    onChange={(e) => setBin(e.target.value.replace(/\D/g, ''))}
                    className="rounded border border-white/10 bg-transparent px-2 py-1"
                />
                <SaveAction
                    label="Save"
                    type="button"
                    onClick={() =>
                        router.put(
                            routes.billing.url(company.id),
                            {
                                billing_name: billingName || null,
                                billing_email: billingEmail || null,
                                bin: bin || null,
                            },
                            { preserveScroll: true },
                        )
                    }
                />
            </span>
            <span className="flex w-full flex-wrap gap-3 text-xs">
                {features.map((f) => (
                    <label key={f.key} className="flex items-center gap-1">
                        <input
                            type="checkbox"
                            checked={!off.includes(f.key)}
                            onChange={(e) =>
                                router.put(
                                    routes.features.url(company.id),
                                    {
                                        disabled: e.target.checked
                                            ? off.filter((k) => k !== f.key)
                                            : [...off, f.key],
                                    },
                                    { preserveScroll: true },
                                )
                            }
                        />
                        {f.label}
                    </label>
                ))}
            </span>
            <Fold
                className="w-full text-xs"
                summary="Duplicate? Merge into another company"
                summaryClassName="cursor-pointer text-zinc-500"
            >
                <div className="mt-2 flex flex-wrap gap-2">
                    <GlassSelect
                        aria-label={`Keep which company instead of ${company.name}`}
                        value={into}
                        onChange={(e) => setInto(e.target.value)}
                        className={INPUT}
                    >
                        <option value="">Keep…</option>
                        {others.map((o) => (
                            <option key={o.id} value={o.id}>
                                {o.name} ({o.contact})
                            </option>
                        ))}
                    </GlassSelect>
                    <input
                        aria-label="Type this company's name to confirm"
                        placeholder={`Type: ${company.name}`}
                        value={typed}
                        onChange={(e) => setTyped(e.target.value)}
                        className={INPUT}
                    />
                    <button
                        type="button"
                        className={BUTTON}
                        disabled={!into || typed !== company.name}
                        onClick={async () =>
                            (await ask(
                                'Move everything and suspend this one?',
                                {
                                    detail: 'This cannot be undone.',
                                    yes: 'Merge',
                                    danger: true,
                                },
                            )) &&
                            router.post(
                                routes.merge.url(company.id),
                                { into, confirm_name: typed },
                                { preserveScroll: true },
                            )
                        }
                    >
                        Merge
                    </button>
                </div>
            </Fold>
            <GlassSelect
                aria-label={`Who looks after ${company.name}`}
                value={company.counselor_id ?? ''}
                onChange={(e) =>
                    router.put(
                        routes.assign.url(company.id),
                        { counselor_admin_id: e.target.value || null },
                        { preserveScroll: true },
                    )
                }
                className={INPUT}
            >
                <option value="">Nobody yet</option>
                {staff.map((s) => (
                    <option key={s.id} value={s.id}>
                        {s.name}
                    </option>
                ))}
            </GlassSelect>
            {company.status === 'suspended' ? (
                <button
                    type="button"
                    className={BUTTON}
                    onClick={() =>
                        router.post(
                            routes.reinstate.url(company.id),
                            {},
                            { preserveScroll: true },
                        )
                    }
                >
                    Reinstate
                </button>
            ) : (
                <span className="flex gap-2">
                    <input
                        aria-label={`Reason to suspend ${company.name}`}
                        placeholder="Reason"
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        className={`${INPUT} w-40`}
                    />
                    <button
                        type="button"
                        className={BUTTON}
                        disabled={!reason}
                        onClick={async () =>
                            (await ask(`Suspend ${company.name}?`, {
                                yes: 'Suspend',
                                danger: true,
                            })) &&
                            router.post(
                                routes.suspend.url(company.id),
                                { reason },
                                { preserveScroll: true },
                            )
                        }
                    >
                        Suspend
                    </button>
                </span>
            )}
        </li>
    );
}

export default function Companies({
    search,
    staff,
    companies,
    features = [],
    industries = [],
}: Props) {
    const [industry, setIndustry] = useState('');
    const [term, setTerm] = useState(search);
    const form = useForm({
        name: '',
        email: '',
        company_name: '',
        industry: '',
    });
    const errors = form.errors as Record<string, string | undefined>;

    return (
        <div className="mx-auto max-w-5xl space-y-4 text-sm text-zinc-300">
            <h1 className="text-2xl font-bold text-white">Client companies</h1>

            <form
                onSubmit={(e) => {
                    e.preventDefault();
                    router.get(
                        routes.index.url(),
                        { search: term },
                        { preserveState: true },
                    );
                }}
                className="flex gap-2"
            >
                <input
                    aria-label="Search"
                    placeholder="Company or email"
                    value={term}
                    onChange={(e) => setTerm(e.target.value)}
                    className={`${INPUT} flex-1`}
                />
                <button type="submit" className={BUTTON}>
                    Search
                </button>
            </form>

            <Fold
                className={CARD}
                summary="Industry list"
                summaryClassName="cursor-pointer"
            >
                <div className="mt-2 flex flex-wrap gap-2">
                    {industries.map((i) => (
                        <button
                            key={i.id}
                            type="button"
                            title="Remove"
                            className={BUTTON}
                            onClick={async () =>
                                (await askDelete(i.name, 'Remove')) &&
                                router.delete(
                                    routes.industries.destroy.url(i.id),
                                    { preserveScroll: true },
                                )
                            }
                        >
                            {i.name} ×
                        </button>
                    ))}
                    <input
                        aria-label="New industry"
                        value={industry}
                        onChange={(e) => setIndustry(e.target.value)}
                        className={INPUT}
                    />
                    <button
                        type="button"
                        className={BUTTON}
                        disabled={!industry}
                        onClick={() =>
                            router.post(
                                routes.industries.store.url(),
                                { name: industry },
                                {
                                    preserveScroll: true,
                                    onSuccess: () => setIndustry(''),
                                },
                            )
                        }
                    >
                        Add
                    </button>
                </div>
            </Fold>

            <ul className="space-y-2">
                {companies.map((c) => (
                    <CompanyRow
                        key={c.id}
                        company={c}
                        staff={staff}
                        features={features}
                        others={companies.filter((o) => o.id !== c.id)}
                    />
                ))}
            </ul>

            <form
                onSubmit={(e) => {
                    e.preventDefault();
                    form.post(routes.store.url(), {
                        preserveScroll: true,
                        onSuccess: () => form.reset(),
                    });
                }}
                className={`${CARD} flex flex-wrap gap-2`}
            >
                <h2 className="w-full text-lg font-bold text-white">
                    Add a client and invite them
                </h2>
                {(
                    [
                        ['name', 'Contact name'],
                        ['email', 'Email'],
                        ['company_name', 'Company (empty for a person)'],
                        ['industry', 'Industry'],
                    ] as const
                ).map(([field, label]) => (
                    <input
                        key={field}
                        aria-label={label}
                        placeholder={label}
                        value={form.data[field]}
                        onChange={(e) => form.setData(field, e.target.value)}
                        className={INPUT}
                    />
                ))}
                <button
                    type="submit"
                    className={BUTTON}
                    disabled={
                        form.processing || !form.data.name || !form.data.email
                    }
                >
                    Send invitation
                </button>
                {(errors.email || errors.name) && (
                    <p className="w-full text-red-400">
                        {errors.email ?? errors.name}
                    </p>
                )}
            </form>
        </div>
    );
}

Companies.layout = (page: ReactNode) => (
    <AdminLayout title="Client companies">{page}</AdminLayout>
);
