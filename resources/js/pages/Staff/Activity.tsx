import type { ReactNode } from 'react';
import { Head } from '@inertiajs/react';
import StaffLayout from '@/components/Layout/StaffLayout';

export default function Activity({
    entries,
}: {
    entries: { id: string; at: string; text: string }[];
}) {
    return (
        <>
            <Head title="My activity" />
            <h1 className="text-3xl font-black">My activity</h1>
            <p className="mt-1 text-sm text-theme-muted">
                The last things you did in the system.
            </p>
            <ul className="neo-panel mt-6 space-y-1 rounded-2xl p-6 text-sm">
                {entries.map((e) => (
                    <li key={e.id}>
                        <span className="mr-3 text-theme-muted">{e.at}</span>
                        {e.text}
                    </li>
                ))}
                {entries.length === 0 && (
                    <li className="text-theme-muted">Nothing yet.</li>
                )}
            </ul>
        </>
    );
}

Activity.layout = (page: ReactNode) => <StaffLayout>{page}</StaffLayout>;
