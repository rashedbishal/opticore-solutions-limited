import type { FormEventHandler, ReactNode } from 'react';
import { Link, useForm } from '@inertiajs/react';
import { QUIET } from '@/cms-glass/buttons';
import GlassSelect from '@/cms-glass/GlassSelect';
import AdminLayout from '@/components/Layout/AdminLayout';
import adminRoutes from '@/routes/admin';

interface Props {
    request: {
        id: string;
        reference: string;
        service: string;
        status: string;
        is_quick_response: boolean;
        submitted_at: string;
        counselor_admin_id: number | null;
        counselor: string | null;
        company: {
            name: string;
            type: string;
            industry: string | null;
            phone: string | null;
        };
        submitted_by: { name: string; email: string } | null;
    };
    summary: { label: string; answer: string; file?: string | null }[];
    extras?: {
        id?: number;
        service: string;
        summary: { label: string; answer: string; file?: string | null }[];
    }[];
    counselors: { id: number; name: string }[];
    quotations: {
        id: string;
        reference: string;
        status: string;
        version: number;
    }[];
}

const CARD = 'rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-6';

export default function OrderRequestShow({
    request,
    summary,
    extras = [],
    counselors,
    quotations,
}: Props) {
    const { data, setData, post, processing, errors } = useForm({
        admin_id: request.counselor_admin_id ?? counselors[0]?.id ?? 0,
    });

    const assign: FormEventHandler = (e) => {
        e.preventDefault();
        post(adminRoutes.orderRequests.assign.url(request.id), {
            preserveScroll: true,
        });
    };

    return (
        <div className="mx-auto max-w-4xl space-y-6">
            <div>
                <p className="font-mono text-xs text-violet-300">
                    {request.reference}
                    {request.is_quick_response && ' · QUICK RESPONSE'}
                </p>
                <h1 className="text-2xl font-bold text-white">
                    {request.service} for {request.company.name}
                </h1>
                <p className="text-sm text-zinc-400">
                    Sent {new Date(request.submitted_at).toLocaleString()}
                    {request.submitted_by &&
                        ` by ${request.submitted_by.name} (${request.submitted_by.email})`}
                </p>
            </div>

            <form onSubmit={assign} className={`${CARD} space-y-3`}>
                <h2 className="text-lg font-bold text-white">Counselor</h2>
                <p className="text-sm text-zinc-400">
                    {request.counselor
                        ? `Assigned to ${request.counselor}.`
                        : 'Nobody has taken this request yet.'}
                </p>
                <div className="flex gap-3">
                    <GlassSelect
                        aria-label="Assign to"
                        value={data.admin_id}
                        onChange={(e) =>
                            setData('admin_id', Number(e.target.value))
                        }
                        className="block flex-1 rounded-lg border border-white/8 bg-white/4 px-3 py-2 text-sm text-white"
                    >
                        {counselors.map((counselor) => (
                            <option key={counselor.id} value={counselor.id}>
                                {counselor.name}
                            </option>
                        ))}
                    </GlassSelect>
                    <button
                        type="submit"
                        disabled={processing || counselors.length === 0}
                        className="rounded-lg border border-violet-400/30 bg-violet-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                    >
                        {request.counselor ? 'Reassign' : 'Assign'}
                    </button>
                </div>
                {errors.admin_id && (
                    <p className="text-xs text-red-400">{errors.admin_id}</p>
                )}
            </form>

            <div className={`${CARD} space-y-3`}>
                <div className="flex items-center justify-between">
                    <h2 className="text-lg font-bold text-white">Quotations</h2>
                    <Link
                        href={adminRoutes.orderRequests.quotations.create.url(
                            request.id,
                        )}
                        className="rounded-lg border border-violet-400/30 bg-violet-600 px-3 py-1.5 text-sm font-semibold text-white"
                    >
                        Write a quotation
                    </Link>
                </div>
                {quotations.length === 0 ? (
                    <p className="text-sm text-zinc-500">No quotation yet.</p>
                ) : (
                    <ul className="space-y-1 text-sm">
                        {quotations.map((quotation) => (
                            <li key={quotation.id}>
                                <Link
                                    href={adminRoutes.orderRequests.quotations.show.url(
                                        {
                                            order_request: request.id,
                                            quotation: quotation.id,
                                        },
                                    )}
                                    className="text-cyan-300 hover:text-cyan-200"
                                >
                                    {quotation.reference}
                                </Link>{' '}
                                <span className="text-zinc-400">
                                    · version {quotation.version} ·{' '}
                                    {quotation.status.replace('_', ' ')}
                                </span>
                            </li>
                        ))}
                    </ul>
                )}
            </div>

            <div className={CARD}>
                <h2 className="mb-3 text-lg font-bold text-white">Client</h2>
                <p className="text-sm text-zinc-300">
                    {request.company.name} ({request.company.type})
                    {request.company.industry &&
                        ` · ${request.company.industry}`}
                    {request.company.phone && ` · ${request.company.phone}`}
                </p>
            </div>

            <div className={CARD}>
                <h2 className="mb-3 text-lg font-bold text-white">
                    What the client asked for
                </h2>
                <dl className="space-y-3">
                    {summary.map((row) => (
                        <div key={row.label}>
                            <dt className="text-xs text-zinc-500">
                                {row.label}
                            </dt>
                            <dd className="text-sm whitespace-pre-line text-zinc-200">
                                {row.file ? (
                                    <a
                                        href={`/admin/order-requests/${request.id}/files/${row.file}`}
                                        className="underline"
                                    >
                                        {row.answer}
                                    </a>
                                ) : (
                                    row.answer
                                )}
                            </dd>
                        </div>
                    ))}
                </dl>
            </div>

            {extras.map((extra) => (
                <div key={extra.service} className={CARD}>
                    <h2 className="mb-3 text-lg font-bold text-white">
                        Also in this order: {extra.service}
                    </h2>
                    <dl className="space-y-3">
                        {extra.summary.map((row) => (
                            <div key={row.label}>
                                <dt className="text-xs text-zinc-500">
                                    {row.label}
                                </dt>
                                <dd className="text-sm whitespace-pre-line text-zinc-200">
                                    {row.file ? (
                                        <a
                                            href={`/admin/order-requests/${request.id}/files/${row.file}?item=${extra.id}`}
                                            className="underline"
                                        >
                                            {row.answer}
                                        </a>
                                    ) : (
                                        row.answer
                                    )}
                                </dd>
                            </div>
                        ))}
                    </dl>
                </div>
            ))}

            <Link
                href={adminRoutes.orderRequests.index.url()}
                className={QUIET}
            >
                ← All requests
            </Link>
        </div>
    );
}

OrderRequestShow.layout = (page: ReactNode) => (
    <AdminLayout title="Order Request">{page}</AdminLayout>
);
