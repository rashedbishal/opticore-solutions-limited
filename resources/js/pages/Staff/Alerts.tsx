import type { ReactNode } from 'react';
import { Head, router } from '@inertiajs/react';
import StaffLayout from '@/components/Layout/StaffLayout';

interface Props {
    alerts: {
        id: number;
        title: string;
        body: string | null;
        url: string | null;
        new: boolean;
        at: string;
    }[];
    digest: boolean;
}

export default function Alerts({ alerts, digest }: Props) {
    return (
        <>
            <Head title="Alerts" />
            <h1 className="text-3xl font-black">Alerts</h1>

            <label className="mt-4 flex items-center gap-2 text-sm">
                <input
                    type="checkbox"
                    checked={digest}
                    onChange={(e) =>
                        router.put(
                            '/staff/alerts/preference',
                            { digest: e.target.checked },
                            { preserveScroll: true },
                        )
                    }
                />
                Send me one summary email a day instead of an email for each
                alert
            </label>

            {alerts.length === 0 ? (
                <p className="mt-6 text-sm text-theme-muted">Nothing yet.</p>
            ) : (
                <ul className="mt-6 space-y-2">
                    {alerts.map((a) => (
                        <li
                            key={a.id}
                            className={`neo-panel rounded-2xl p-4 text-sm ${a.new ? 'border-cyan-500' : ''}`}
                        >
                            <p className="font-bold">
                                {a.title}
                                {a.new && (
                                    <span className="ml-2 text-xs text-cyan-500">
                                        new
                                    </span>
                                )}
                            </p>
                            {a.body && <p>{a.body}</p>}
                            <p className="mt-1 text-xs text-theme-muted">
                                {a.at}
                                {a.url && (
                                    <a
                                        href={a.url}
                                        className="ml-3 font-bold text-cyan-500"
                                    >
                                        Open
                                    </a>
                                )}
                            </p>
                        </li>
                    ))}
                </ul>
            )}
        </>
    );
}

Alerts.layout = (page: ReactNode) => <StaffLayout>{page}</StaffLayout>;
