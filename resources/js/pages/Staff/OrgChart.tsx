import type { ReactNode } from 'react';
import { Head } from '@inertiajs/react';
import StaffLayout from '@/components/Layout/StaffLayout';

interface Person {
    id: number;
    manager_id: number | null;
    name: string;
    title: string;
    department: string;
}

function Branch({ person, people }: { person: Person; people: Person[] }) {
    const reports = people.filter((p) => p.manager_id === person.id);

    return (
        <li>
            <p>
                <strong>{person.name}</strong>{' '}
                <span className="text-xs text-theme-muted">
                    {person.title} · {person.department}
                </span>
            </p>
            {reports.length > 0 && (
                <ul className="mt-1 ml-2 space-y-1 border-l border-theme pl-4">
                    {reports.map((r) => (
                        <Branch key={r.id} person={r} people={people} />
                    ))}
                </ul>
            )}
        </li>
    );
}

export default function OrgChart({ people }: { people: Person[] }) {
    // People with no manager, or whose manager has left, start a branch.
    const ids = new Set(people.map((p) => p.id));
    const tops = people.filter(
        (p) => p.manager_id === null || !ids.has(p.manager_id),
    );

    return (
        <>
            <Head title="Organisation chart" />
            <h1 className="text-3xl font-black">Organisation chart</h1>
            <ul className="neo-panel mt-6 space-y-3 rounded-2xl p-6 text-sm">
                {tops.map((p) => (
                    <Branch key={p.id} person={p} people={people} />
                ))}
            </ul>
        </>
    );
}

OrgChart.layout = (page: ReactNode) => <StaffLayout>{page}</StaffLayout>;
