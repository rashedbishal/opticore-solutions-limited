import type {
    LeadDetail as LeadDetailData,
    LeadDetailOptions,
} from '@/types/leads';
import type { ReactNode } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import { ArrowLeft } from 'lucide-react';
import { useState } from 'react';
import GlassSelect from '@/cms-glass/GlassSelect';
import LeadDetail from '@/components/Admin/Leads/LeadDetail';
import LeadsLiveRefresh from '@/components/Admin/Leads/LeadsLiveRefresh';
import AdminLayout from '@/components/Layout/AdminLayout';
import { ask } from '@/lib/ask';
import leadRoutes from '@/routes/admin/leads';

interface Props extends LeadDetailOptions {
    lead: LeadDetailData;
    convertServices?: { id: string; name: string }[] | null;
}

/** Turn a won lead into a client, optionally with a draft quotation. */
function ConvertCard({
    leadId,
    services,
}: {
    leadId: string;
    services: { id: string; name: string }[];
}) {
    const [service, setService] = useState('');
    const errors = usePage().props.errors as Record<string, string | undefined>;

    return (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-4 text-sm text-zinc-300">
            <span className="font-bold text-white">
                Make this lead a client
            </span>
            <GlassSelect
                aria-label="Service for a draft quotation"
                value={service}
                onChange={(e) => setService(e.target.value)}
                className="rounded-lg border border-white/10 bg-[#060c1a] px-3 py-1.5"
            >
                <option value="">No quotation yet</option>
                {services.map((s) => (
                    <option key={s.id} value={s.id}>
                        Draft a quotation for {s.name}
                    </option>
                ))}
            </GlassSelect>
            <button
                type="button"
                className="rounded-lg border border-white/10 px-3 py-1.5"
                onClick={async () =>
                    (await ask(
                        'Create a client account and email them an invitation?',
                        { yes: 'Create and send' },
                    )) &&
                    router.post(
                        `/admin/leads/${leadId}/convert`,
                        service ? { service_id: service } : {},
                    )
                }
            >
                Convert
            </button>
            {errors.convert && (
                <span className="w-full text-red-400">{errors.convert}</span>
            )}
        </div>
    );
}

/** A lead on its own page (the same detail as the side panel). */
export default function LeadShow({ lead, convertServices, ...options }: Props) {
    return (
        <div className="mx-auto max-w-5xl space-y-4">
            <LeadsLiveRefresh only={['lead']} />
            <h1 className="sr-only">{lead.name}</h1>

            <Link
                href={leadRoutes.index.url()}
                className="inline-flex items-center gap-2 font-mono text-xs text-zinc-400 transition-colors hover:text-white"
            >
                <ArrowLeft className="h-4 w-4" /> All leads
            </Link>
            {convertServices && (
                <ConvertCard leadId={lead.id} services={convertServices} />
            )}
            <LeadDetail lead={lead} {...options} />
        </div>
    );
}

LeadShow.layout = (page: ReactNode) => (
    <AdminLayout title="Lead">{page}</AdminLayout>
);
