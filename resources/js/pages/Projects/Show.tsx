import type { RoomMessage } from '@/components/Projects/RoomPanel';
import type { SharedPageProps } from '@/types';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { useState } from 'react';
import { QUIET } from '@/cms-glass/buttons';
import { clientLayout } from '@/cms-glass/ClientGlass';
import GlassSelect from '@/cms-glass/GlassSelect';
import RoomPanel from '@/components/Projects/RoomPanel';
import { WhatsAppIcon } from '@/components/UI/SocialIcons';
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
        review?: { rating: number; comment: string | null } | null;
    };
    room?: RoomMessage[] | null;
    milestones: {
        id: string;
        name: string;
        due_on: string | null;
        done: boolean;
    }[];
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
                className="font-bold wrap-anywhere text-cyan-500"
            >
                Version {version.version}: {version.file}
            </a>
            <span className="ml-2 inline-block text-xs text-theme-muted">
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

function ReviewBox({ project }: { project: Props['project'] }) {
    const [rating, setRating] = useState(5);
    const [comment, setComment] = useState('');

    if (project.review) {
        return (
            <p className="mb-6 text-sm text-theme-muted">
                Your review: {project.review.rating} of 5
                {project.review.comment && ` · ${project.review.comment}`}
            </p>
        );
    }

    return (
        <div className="neo-panel mb-6 space-y-2 rounded-2xl p-5 text-sm">
            <p className="font-bold">How did we do?</p>
            <GlassSelect
                aria-label="Rating"
                value={rating}
                onChange={(e) => setRating(Number(e.target.value))}
                className="rounded-xl border border-theme bg-theme-surface px-3 py-2"
            >
                {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>
                        {n} of 5
                    </option>
                ))}
            </GlassSelect>
            <textarea
                aria-label="Your comments"
                rows={3}
                placeholder="A few words (optional)"
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                className="w-full rounded-xl border border-theme bg-theme-surface px-3 py-2"
            />
            <button
                type="button"
                onClick={() =>
                    router.post(
                        `/projects/${project.id}/review`,
                        { rating, comment: comment || null },
                        { preserveScroll: true },
                    )
                }
                className="rounded-xl bg-foreground px-5 py-2 text-xs font-black tracking-widest text-background uppercase"
            >
                Send my review
            </button>
        </div>
    );
}

export default function ProjectShow({
    project,
    deliverables,
    milestones,
    room,
}: Props) {
    const whatsappLink =
        usePage<SharedPageProps>().props.siteSettings?.whatsappLink;

    return (
        <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6 md:py-8 lg:px-8">
            <Head title={project.name} />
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
            {project.delivered_on && <ReviewBox project={project} />}

            {milestones.length > 0 && (
                <section className="neo-panel mb-6 rounded-2xl p-6">
                    <h2 className="mb-2 text-lg font-bold text-foreground">
                        Milestones
                    </h2>
                    <ul className="space-y-1 text-sm text-theme">
                        {milestones.map((m) => (
                            <li key={m.id} className="flex flex-wrap gap-2">
                                <span aria-hidden>{m.done ? '✓' : '○'}</span>
                                <span
                                    className={
                                        m.done ? 'line-through opacity-70' : ''
                                    }
                                >
                                    {m.name}
                                </span>
                                {m.due_on && (
                                    <span className="text-theme-muted">
                                        {m.done ? 'was due' : 'due'} {m.due_on}
                                    </span>
                                )}
                            </li>
                        ))}
                    </ul>
                </section>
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
                    {whatsappLink && (
                        <a
                            href={whatsappLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={`${QUIET} mb-2 inline-flex items-center gap-2`}
                        >
                            <WhatsAppIcon
                                aria-hidden="true"
                                className="h-4 w-4 shrink-0"
                            />
                            Prefer a call? Talk to us on WhatsApp →
                        </a>
                    )}
                    <RoomPanel
                        messages={room}
                        postUrl={`/projects/${project.id}/messages`}
                        fileUrl={(id) => `/projects/messages/${id}/file`}
                    />
                </section>
            )}

            <Link href={clientProjects.index.url()} className={QUIET}>
                ← All projects
            </Link>
        </div>
    );
}

ProjectShow.layout = clientLayout;
