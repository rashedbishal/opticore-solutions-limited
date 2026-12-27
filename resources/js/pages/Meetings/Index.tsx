import { Head, router } from '@inertiajs/react';
import { clientLayout } from '@/cms-glass/ClientGlass';
import OrderTabs from '@/components/Orders/OrderTabs';

interface Props {
    meetings: {
        id: string;
        title: string;
        agenda: string | null;
        when: string;
        duration: number;
        location: string | null;
        link: string | null;
        status: string;
        response: string;
    }[];
}

export default function Meetings({ meetings }: Props) {
    return (
        <div className="mx-auto max-w-2xl px-4 pt-28 pb-24 md:pt-36">
            <Head title="My meetings" />
            <OrderTabs />
            <h1 className="mb-6 text-3xl font-black text-foreground">
                My meetings
            </h1>
            {meetings.length === 0 && (
                <p className="text-sm text-theme-muted">No meetings planned.</p>
            )}
            <ul className="space-y-3">
                {meetings.map((m) => (
                    <li
                        key={m.id}
                        className="neo-panel rounded-2xl p-5 text-sm text-theme"
                    >
                        <p className="font-bold text-foreground">{m.title}</p>
                        <p>
                            {m.when} (Dhaka time) · {m.duration} min
                            {m.location && ` · ${m.location}`}
                        </p>
                        {m.link && (
                            <a
                                href={m.link}
                                target="_blank"
                                rel="noreferrer"
                                className="font-bold text-cyan-500"
                            >
                                Join link
                            </a>
                        )}
                        {m.agenda && (
                            <p className="mt-1 whitespace-pre-line">
                                {m.agenda}
                            </p>
                        )}
                        {m.status === 'cancelled' ? (
                            <p className="mt-2 text-red-500">Cancelled</p>
                        ) : (
                            <p className="mt-3 flex items-center gap-3">
                                Will you come?
                                {(['yes', 'no'] as const).map((response) => (
                                    <button
                                        key={response}
                                        type="button"
                                        aria-pressed={m.response === response}
                                        onClick={() =>
                                            router.post(
                                                `/meetings/${m.id}/response`,
                                                { response },
                                                { preserveScroll: true },
                                            )
                                        }
                                        className={`rounded-lg border border-theme px-4 py-2 text-xs font-bold ${m.response === response ? 'bg-foreground text-background' : ''}`}
                                    >
                                        {response === 'yes' ? 'Yes' : 'No'}
                                    </button>
                                ))}
                            </p>
                        )}
                    </li>
                ))}
            </ul>
        </div>
    );
}

Meetings.layout = clientLayout;
