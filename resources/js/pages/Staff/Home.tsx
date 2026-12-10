import type { ReactNode } from 'react';
import { Head } from '@inertiajs/react';
import StaffLayout from '@/components/Layout/StaffLayout';

interface Props {
    employee: {
        name: string;
        code: string;
        department: string;
        designation: string;
        type: string;
        joined_on: string;
        is_team_leader: boolean;
        manager: string | null;
        secondary_managers: string[];
        team: { name: string }[];
    };
    links: { cms: boolean; meals: boolean };
}

export default function StaffHome({ employee, links }: Props) {
    return (
        <>
            <Head title="Staff home" />
            <h1 className="text-3xl font-black">Hello, {employee.name}</h1>
            <p className="mt-1 text-sm text-theme-muted">
                {employee.designation} · {employee.department}
                {employee.is_team_leader && ' · Team Leader'}
            </p>

            <dl className="neo-panel mt-8 grid gap-4 rounded-2xl p-6 text-sm sm:grid-cols-2">
                <div>
                    <dt className="text-xs font-bold text-theme-muted">
                        Employee ID
                    </dt>
                    <dd>{employee.code}</dd>
                </div>
                <div>
                    <dt className="text-xs font-bold text-theme-muted">
                        Employment
                    </dt>
                    <dd>{employee.type}</dd>
                </div>
                <div>
                    <dt className="text-xs font-bold text-theme-muted">
                        Joined
                    </dt>
                    <dd>{employee.joined_on}</dd>
                </div>
                <div>
                    <dt className="text-xs font-bold text-theme-muted">
                        Reports to
                    </dt>
                    <dd>
                        {employee.manager ?? 'Nobody set yet'}
                        {employee.secondary_managers.length > 0 &&
                            ` (also ${employee.secondary_managers.join(', ')})`}
                    </dd>
                </div>
            </dl>

            {employee.team.length > 0 && (
                <section className="mt-8">
                    <h2 className="mb-2 text-lg font-bold">Your team</h2>
                    <ul className="space-y-1 text-sm">
                        {employee.team.map((member) => (
                            <li key={member.name}>{member.name}</li>
                        ))}
                    </ul>
                </section>
            )}

            {(links.cms || links.meals) && (
                <section className="mt-8">
                    <h2 className="mb-2 text-lg font-bold">Your tools</h2>
                    <ul className="space-y-1 text-sm font-bold text-cyan-500">
                        {links.cms && (
                            <li>
                                <a href="/admin">Open the admin panel</a>
                            </li>
                        )}
                        {links.meals && (
                            <li>
                                <a href="/admin/meal-management">
                                    Office lunch
                                </a>
                            </li>
                        )}
                    </ul>
                </section>
            )}
        </>
    );
}

StaffHome.layout = (page: ReactNode) => <StaffLayout>{page}</StaffLayout>;
