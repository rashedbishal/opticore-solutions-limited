import type { ReactNode } from 'react';
import { Link } from '@inertiajs/react';
import { QUIET } from '@/cms-glass/buttons';
import AdminLayout from '@/components/Layout/AdminLayout';
import adminRoutes from '@/routes/admin';

interface Props {
    name: string;
    steps: {
        position: number;
        title: string;
        hours: string;
        due_on: string | null;
        assignee: string | null;
        after: number | null;
        warnings: string[];
    }[];
}

export default function Simulation({ name, steps }: Props) {
    return (
        <div className="mx-auto max-w-3xl space-y-4 text-sm text-zinc-300">
            <h1 className="text-2xl font-bold text-white">Trial run: {name}</h1>
            <p className="text-zinc-400">
                What would happen if this template were applied today. Nothing
                has been created.
            </p>
            <ol className="divide-y divide-white/5 rounded-xl border border-violet-500/15 bg-[#060c1a]/80 px-4">
                {steps.map((s) => (
                    <li key={s.position} className="py-2">
                        <p>
                            <span className="mr-2 text-zinc-500">
                                {s.position}.
                            </span>
                            <strong className="text-white">{s.title}</strong> ·{' '}
                            {s.hours}h{s.due_on && ` · due ${s.due_on}`}
                            {s.after !== null && ` · after #${s.after}`}
                            {' · '}
                            {s.assignee ?? 'Team Leader assigns'}
                        </p>
                        {s.warnings.map((w) => (
                            <p key={w} className="text-xs text-amber-300">
                                {w}
                            </p>
                        ))}
                    </li>
                ))}
            </ol>
            <Link
                href={adminRoutes.projects.templates.index.url()}
                className={QUIET}
            >
                ← Templates
            </Link>
        </div>
    );
}

Simulation.layout = (page: ReactNode) => (
    <AdminLayout title="Trial run">{page}</AdminLayout>
);
