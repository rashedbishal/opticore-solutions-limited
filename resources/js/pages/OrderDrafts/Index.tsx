import type { FormEventHandler } from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
import { Plus, Trash2 } from 'lucide-react';
import { QUIET } from '@/cms-glass/buttons';
import { clientLayout } from '@/cms-glass/ClientGlass';
import GlassSelect from '@/cms-glass/GlassSelect';
import { askDelete } from '@/lib/ask';
import { shortDate } from '@/lib/money';
import orderDrafts from '@/routes/order-drafts';

interface Draft {
    id: string;
    service: string;
    last_saved_at: string;
    expires_at: string;
}

interface Props {
    drafts: Draft[];
    services: { id: string; name: string; category: string | null }[];
    limit: number;
}

export default function OrderDraftsIndex({ drafts, services, limit }: Props) {
    const { data, setData, post, processing, errors } = useForm({
        service_id: services[0]?.id ?? '',
    });
    const { delete: destroy } = useForm();

    const start: FormEventHandler = (e) => {
        e.preventDefault();
        post(orderDrafts.store.url());
    };

    return (
        <div className="px-4 py-6 sm:px-6 md:py-8 lg:px-8">
            <Head title="Start an order" />
            <h1 className="mb-6 text-3xl font-black text-foreground">
                Start an order
            </h1>

            {/* the wide column: the start form beside the unfinished orders */}
            <div className="portal-split">
                <form
                    onSubmit={start}
                    className="neo-panel mb-10 space-y-4 rounded-2xl p-6"
                >
                    <label
                        htmlFor="service_id"
                        className="block text-sm font-bold text-theme"
                    >
                        What do you need?
                    </label>
                    {services.length === 0 ? (
                        <p className="text-sm text-theme-muted">
                            No services can be ordered online yet.
                        </p>
                    ) : (
                        <GlassSelect
                            id="service_id"
                            value={data.service_id}
                            onChange={(e) =>
                                setData('service_id', e.target.value)
                            }
                            className="w-full rounded-xl border border-theme bg-theme-surface px-4 py-3 text-sm text-theme"
                        >
                            {services.map((service) => (
                                <option key={service.id} value={service.id}>
                                    {service.category
                                        ? `${service.category} — ${service.name}`
                                        : service.name}
                                </option>
                            ))}
                        </GlassSelect>
                    )}
                    {errors.service_id && (
                        <p className="text-sm text-red-500">
                            {errors.service_id}
                        </p>
                    )}
                    <button
                        type="submit"
                        disabled={processing || services.length === 0}
                        className="flex items-center gap-2 rounded-xl bg-foreground px-5 py-3 text-xs font-black tracking-widest text-background uppercase disabled:opacity-50"
                    >
                        <Plus className="h-4 w-4" /> Start
                    </button>
                </form>

                <section>
                    <h2 className="mb-3 text-lg font-bold text-foreground">
                        Your unfinished orders ({drafts.length} of {limit})
                    </h2>
                    {drafts.length === 0 ? (
                        <p className="text-sm text-theme-muted">
                            Nothing saved yet. Anything you start is saved
                            automatically.
                        </p>
                    ) : (
                        <ul className="space-y-3">
                            {drafts.map((draft) => (
                                <li
                                    key={draft.id}
                                    className="neo-panel flex items-center justify-between gap-4 rounded-2xl p-4"
                                >
                                    <div>
                                        <p className="font-bold text-theme">
                                            {draft.service}
                                        </p>
                                        <p className="text-xs text-theme-muted">
                                            Saved{' '}
                                            {shortDate(draft.last_saved_at)} ·
                                            kept until{' '}
                                            {shortDate(draft.expires_at)}
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <Link
                                            href={orderDrafts.show.url(
                                                draft.id,
                                            )}
                                            className={QUIET}
                                        >
                                            Continue
                                        </Link>
                                        <button
                                            type="button"
                                            aria-label={`Delete ${draft.service} draft`}
                                            onClick={async () =>
                                                (await askDelete(
                                                    draft.service,
                                                )) &&
                                                destroy(
                                                    orderDrafts.destroy.url(
                                                        draft.id,
                                                    ),
                                                )
                                            }
                                            data-icon
                                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-red-400 hover:text-red-300"
                                        >
                                            <Trash2 className="h-4 w-4" />
                                        </button>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    )}
                </section>
            </div>
        </div>
    );
}

OrderDraftsIndex.layout = clientLayout;
