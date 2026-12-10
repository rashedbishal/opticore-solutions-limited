import { Head, Link, router, usePage } from '@inertiajs/react';
import { useState } from 'react';
import OrderTabs from '@/components/Orders/OrderTabs';
import RoomPanel, { type RoomMessage } from '@/components/Projects/RoomPanel';
import clientProjects from '@/routes/projects';

interface Version {
    id: string;
    version: number;
    file: string;
    released_at: string | null;
    decision: string | null;
    note: string | null;
    can_decide: boolean;
}

interface Props {
    project: {
        id: string;
        reference: string;
        name: string;
        status: string;
        progress: number;
        due_on: string | null;
        delivered_on?: string | null;
    };
    room?: RoomMessage[] | null;
    deliverables: {
        id: string;
        name: string;
        revisions: number;
        versions: Version[];
    }[];
}

function VersionRow({ version }: { version: Version }) {
    const [note, setNote] = useState('');
    const errors = usePage().props.errors as Record<string, string | undefined>;
    const decide = (approve: boolean) =>
        router.post(
            clientProjects.versions.decide.url(version.id),
            { approve, note },
            { preserveScroll: true },
        );

    return (
        <li className="border-t border-theme py-3 text-sm text-theme">
            <a
                href={clientProjects.versions.download.url(version.id)}
                className="font-bold text-cyan-500"
            >
                Version {version.version}: {version.file}
            </a>
            <span className="ml-2 text-xs text-theme-muted">
                sent {version.released_at}
            </span>
            {version.decision === 'approved' && (
                <p className="text-emerald-500">You approved this.</p>
            )}
            {version.decision === 'changes_requested' && (
                <p className="text-amber-500">
                    You asked for changes: {version.note}
                </p>
            )}
            {version.can_decide && (
                <div className="mt-2 space-y-2">
                    <label
                        htmlFor={`note-${version.id}`}
                        className="block text-xs font-bold"
                    >
                        What should we change? (needed if you ask for changes)
                    </label>
                    <textarea
                        id={`note-${version.id}`}
                        rows={2}
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        className="w-full rounded-xl border border-theme bg-theme-surface px-3 py-2 text-sm"
                    />
                    {(errors.note || errors.decision) && (
                        <p className="text-xs text-red-500">
                            {errors.note ?? errors.decision}
                        </p>
                    )}
                    <div className="flex gap-3">
                        <button
                            type="button"
                            onClick={() => decide(true)}
                            className="rounded-xl bg-foreground px-4 py-2 text-xs font-black text-background uppercase"
                        >
                            Approve
                        </button>
                        <button
                            type="button"
                            onClick={() => decide(false)}
                            className="rounded-xl border border-theme px-4 py-2 text-xs font-bold"
                        >
                            Ask for changes
                        </button>
                    </div>
                </div>
            )}
        </li>
    );
}

export default function ProjectShow({
    project,
    deliverables,
    room,
}: Props) {
    return (
        <div className="mx-auto max-w-2xl px-4 py-24">
            <Head title={project.name} />
            <OrderTabs />
            <p className="text-xs font-bold tracking-widest text-theme-muted uppercase">
                {project.reference}
            </p>
            <h1 className="mb-2 text-3xl font-black text-foreground">
                {project.name}
            </h1>
            <p className="mb-6 text-sm text-theme">
                {project.status} · {project.progress}% done
                {project.due_on && ` · due ${project.due_on}`}
            </p>

            {project.delivered_on && (
                <p className="mb-6 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-500">
                    Delivered on {project.delivered_on}. Thank you.
                </p>
            )}

            <h2 className="mb-2 text-lg font-bold text-foreground">
                Your files
            </h2>
            {deliverables.length === 0 ? (
                <p className="text-sm text-theme-muted">
                    Nothing to review yet. We will tell you when a file is
                    ready.
                </p>
            ) : (
                deliverables.map((d) => (
                    <section
                        key={d.id}
                        className="neo-panel mb-4 rounded-2xl p-5"
                    >
                        <h3 className="font-bold text-foreground">
                            {d.name}
                            {d.revisions > 0 && (
                                <span className="ml-2 text-xs font-normal text-theme-muted">
                                    {d.revisions} change request
                                    {d.revisions > 1 ? 's' : ''} so far
                                </span>
                            )}
                        </h3>
                        <ul>
                            {d.versions.map((v) => (
                                <VersionRow key={v.id} version={v} />
                            ))}
                        </ul>
                    </section>
                ))
            )}

            {room && (
                <section className="mb-6">
                    <h2 className="mb-2 text-lg font-bold text-foreground">
                        Messages
                    </h2>
                    <RoomPanel
                        messages={room}
                        postUrl={`/projects/${project.id}/messages`}
                        fileUrl={(id) => `/projects/messages/${id}/file`}
                    />
                </section>
            )}

            <Link
                href={clientProjects.index.url()}
                className="text-sm font-bold text-cyan-500"
            >
                ← All projects
            </Link>
        </div>
    );
}
