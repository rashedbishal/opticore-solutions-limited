import { Head, Link } from '@inertiajs/react';
import { clientLayout } from '@/cms-glass/ClientGlass';
import OrderTabs from '@/components/Orders/OrderTabs';
import clientProjects from '@/routes/projects';

interface Props {
    projects: {
        id: string;
        reference: string;
        name: string;
        status: string;
        progress: number;
        due_on: string | null;
        next?: string;
    }[];
}

export default function ProjectsIndex({ projects }: Props) {
    return (
        <div className="mx-auto max-w-3xl px-4 pt-28 pb-24 md:pt-36">
            <Head title="My projects" />
            <OrderTabs />
            <h1 className="mb-6 text-3xl font-black text-foreground">
                My projects
            </h1>
            {projects.length === 0 ? (
                <p className="text-sm text-theme-muted">
                    Your projects appear here once your order is confirmed and
                    work is set up.
                </p>
            ) : (
                <ul className="space-y-3">
                    {projects.map((p) => (
                        <li key={p.id} className="neo-panel rounded-2xl p-5">
                            <Link
                                href={clientProjects.show.url(p.id)}
                                className="font-bold text-cyan-500"
                            >
                                {p.reference} · {p.name}
                            </Link>
                            <p className="mt-1 text-sm text-theme">
                                {p.status} · {p.progress}% done
                                {p.due_on && ` · due ${p.due_on}`}
                            </p>
                            {p.next && (
                                <p
                                    className={`mt-1 text-xs font-bold ${p.next.startsWith('Your turn') ? 'text-amber-500' : 'text-theme-muted'}`}
                                >
                                    {p.next}
                                </p>
                            )}
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}

ProjectsIndex.layout = clientLayout;
