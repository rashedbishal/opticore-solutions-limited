import type { ReactNode } from 'react';
import { Head, router, usePage } from '@inertiajs/react';
import { useState } from 'react';
import GlassDate from '@/cms-glass/GlassDate';
import GlassSelect from '@/cms-glass/GlassSelect';
import StaffLayout from '@/components/Layout/StaffLayout';
import { Fold } from '@/components/UI/Fold';
import { askWhy } from '@/lib/ask';

interface Task {
    id: string;
    title: string;
    project: string;
    status_id: number;
    priority?: string;
    due_on: string | null;
    first_due_on?: string | null;
    assignee_ids: number[];
    assignees: string[];
    flags: { id: number; by: string; reason: string }[];
    extension?: {
        id: number;
        by: string;
        date: string;
        reason: string;
    } | null;
}

interface Props {
    statuses: { id: number; name: string }[];
    mine: Task[];
    team_tasks: Task[];
    waiting: { id: string; name: string; project: string }[];
    departments?: { id: number; name: string }[];
    offers?: {
        id: number;
        task: string;
        project: string;
        by: string;
        reason: string;
    }[];
    members: {
        id: number;
        name: string;
        level?: number | null;
        skills?: string | null;
    }[];
}

const INPUT =
    'rounded-lg border border-theme bg-theme-surface px-2 py-1 text-sm';
const BUTTON = 'rounded-lg border border-theme px-3 py-1 text-xs font-bold';

const post = (url: string, data: Record<string, string | boolean>) =>
    router.post(url, data, { preserveScroll: true });

function TaskCard({
    task,
    statuses,
    members,
    leader,
    departments = [],
}: {
    departments?: { id: number; name: string }[];
    task: Task;
    statuses: Props['statuses'];
    members: Props['members'];
    leader: boolean;
}) {
    const [text, setText] = useState('');
    const [answer, setAnswer] = useState('');
    const [counter, setCounter] = useState('');
    const [date, setDate] = useState('');
    const [why, setWhy] = useState('');
    const [target, setTarget] = useState('');
    const [because, setBecause] = useState('');
    const assign = async (assignees: number[]) =>
        router.put(
            `/staff/tasks/${task.id}/assignees`,
            {
                assignees,
                reason:
                    task.assignee_ids.length > 0
                        ? ((await askWhy('Why is this changing?', {
                              detail: 'The people involved are told.',
                              yes: 'Save',
                              no: 'Skip',
                          })) ?? undefined)
                        : undefined,
            },
            { preserveScroll: true },
        );

    return (
        <li className="neo-panel space-y-2 rounded-2xl p-4 text-sm">
            <div className="flex flex-wrap items-center gap-2">
                <span className="flex-1">
                    <strong>{task.title}</strong>
                    {task.priority && task.priority !== 'medium' && (
                        <span className="ml-2 rounded bg-amber-500/15 px-1.5 py-0.5 text-xs text-amber-600 capitalize">
                            {task.priority}
                        </span>
                    )}
                    <span className="block text-xs text-theme-muted">
                        {task.project}
                        {task.due_on && ` · due ${task.due_on}`}
                        {task.first_due_on &&
                            ` (first date ${task.first_due_on})`}
                    </span>
                </span>
                <GlassSelect
                    aria-label={`Status of ${task.title}`}
                    value={task.status_id}
                    onChange={(e) =>
                        router.put(
                            `/staff/tasks/${task.id}/status`,
                            { status_id: e.target.value },
                            { preserveScroll: true },
                        )
                    }
                    className={INPUT}
                >
                    {statuses.map((s) => (
                        <option key={s.id} value={s.id}>
                            {s.name}
                        </option>
                    ))}
                </GlassSelect>
            </div>

            {leader && (
                <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs">
                        {task.assignees.join(', ') || 'Nobody yet'}
                    </span>
                    <GlassSelect
                        aria-label={`Assign ${task.title}`}
                        value=""
                        onChange={(e) => {
                            const id = Number(e.target.value);

                            if (id) {
                                assign(
                                    task.assignee_ids.includes(id)
                                        ? task.assignee_ids.filter(
                                              (a) => a !== id,
                                          )
                                        : [...task.assignee_ids, id],
                                );
                            }
                        }}
                        className={INPUT}
                    >
                        <option value="">Add or remove…</option>
                        {members.map((m) => (
                            <option key={m.id} value={m.id}>
                                {task.assignee_ids.includes(m.id) ? '✓ ' : ''}
                                {m.name}
                            </option>
                        ))}
                    </GlassSelect>
                </div>
            )}

            {leader && departments.length > 0 && (
                <Fold
                    summary="Offer to another department"
                    summaryClassName="cursor-pointer text-xs"
                >
                    <div className="mt-1 flex flex-wrap gap-2">
                        <GlassSelect
                            aria-label="Department to offer to"
                            value={target}
                            onChange={(e) => setTarget(e.target.value)}
                            className={INPUT}
                        >
                            <option value="">Department…</option>
                            {departments.map((d) => (
                                <option key={d.id} value={d.id}>
                                    {d.name}
                                </option>
                            ))}
                        </GlassSelect>
                        <input
                            aria-label="Why move it"
                            placeholder="Why"
                            value={because}
                            onChange={(e) => setBecause(e.target.value)}
                            className={`${INPUT} flex-1`}
                        />
                        <button
                            type="button"
                            className={BUTTON}
                            disabled={!target || !because}
                            onClick={() =>
                                post(`/staff/tasks/${task.id}/transfer`, {
                                    to_department_id: target,
                                    reason: because,
                                })
                            }
                        >
                            Offer
                        </button>
                    </div>
                </Fold>
            )}

            {task.extension ? (
                <p className="text-amber-500">
                    {task.extension.by} asks for {task.extension.date}:{' '}
                    {task.extension.reason}
                    {leader && (
                        <span className="ml-2 inline-flex flex-wrap items-center gap-2">
                            <input
                                aria-label="Your answer"
                                placeholder="Answer (optional)"
                                value={answer}
                                onChange={(e) => setAnswer(e.target.value)}
                                className={INPUT}
                            />
                            <GlassDate
                                type="date"
                                aria-label="A different date, if you refuse"
                                title="A different date, if you refuse"
                                value={counter}
                                onChange={(e) => setCounter(e.target.value)}
                                className={INPUT}
                            />
                            {[true, false].map((approve) => (
                                <button
                                    key={String(approve)}
                                    type="button"
                                    className={BUTTON}
                                    onClick={() =>
                                        post(
                                            `/staff/tasks/more-time/${task.extension!.id}`,
                                            {
                                                approve,
                                                answer,
                                                counter_due_on: approve
                                                    ? ''
                                                    : counter,
                                            },
                                        )
                                    }
                                >
                                    {approve
                                        ? 'Give the time'
                                        : counter
                                          ? 'No, use this date'
                                          : 'No'}
                                </button>
                            ))}
                        </span>
                    )}
                </p>
            ) : (
                !leader && (
                    <Fold
                        summary="Need more time?"
                        summaryClassName="cursor-pointer text-xs"
                    >
                        <div className="mt-1 flex flex-wrap gap-2">
                            <GlassDate
                                type="date"
                                aria-label="New due date"
                                value={date}
                                onChange={(e) => setDate(e.target.value)}
                                className={INPUT}
                            />
                            <input
                                aria-label="Why more time"
                                placeholder="Why"
                                value={why}
                                onChange={(e) => setWhy(e.target.value)}
                                className={`${INPUT} flex-1`}
                            />
                            <button
                                type="button"
                                className={BUTTON}
                                disabled={!date || !why}
                                onClick={() =>
                                    post(`/staff/tasks/${task.id}/more-time`, {
                                        due_on: date,
                                        reason: why,
                                    })
                                }
                            >
                                Ask
                            </button>
                        </div>
                    </Fold>
                )
            )}

            {task.flags.map((f) => (
                <p key={f.id} className="text-amber-500">
                    Problem ({f.by}): {f.reason}
                </p>
            ))}

            {(leader ? task.flags.length > 0 : true) && (
                <div className="flex gap-2">
                    <input
                        aria-label={
                            leader
                                ? 'Your decision'
                                : 'Something wrong? Tell your Team Leader'
                        }
                        placeholder={
                            leader ? 'Your decision' : 'Tell your Team Leader…'
                        }
                        value={text}
                        onChange={(e) => setText(e.target.value)}
                        className={`${INPUT} flex-1`}
                    />
                    <button
                        type="button"
                        className={BUTTON}
                        disabled={!text}
                        onClick={() => {
                            post(
                                leader
                                    ? `/staff/tasks/flags/${task.flags[0].id}/resolve`
                                    : `/staff/tasks/${task.id}/flag`,
                                leader
                                    ? { resolution: text }
                                    : { reason: text },
                            );
                            setText('');
                        }}
                    >
                        {leader ? 'Answer' : 'Send'}
                    </button>
                </div>
            )}
        </li>
    );
}

function Member({ member }: { member: Props['members'][number] }) {
    const [level, setLevel] = useState(String(member.level ?? ''));
    const [skills, setSkills] = useState(member.skills ?? '');

    return (
        <li className="flex flex-wrap items-center gap-2">
            <span className="w-40">{member.name}</span>
            <GlassSelect
                aria-label={`Level of ${member.name}`}
                value={level}
                onChange={(e) => setLevel(e.target.value)}
                className={INPUT}
            >
                <option value="">Level…</option>
                {[1, 2, 3, 4, 5].map((n) => (
                    <option key={n} value={n}>
                        {n}
                    </option>
                ))}
            </GlassSelect>
            <input
                aria-label={`Skills of ${member.name}`}
                placeholder="Skills"
                value={skills}
                onChange={(e) => setSkills(e.target.value)}
                className={`${INPUT} flex-1`}
            />
            <button
                type="button"
                className={BUTTON}
                onClick={() =>
                    router.put(
                        `/staff/team/${member.id}`,
                        { skill_level: level || null, skills },
                        { preserveScroll: true },
                    )
                }
            >
                Save
            </button>
        </li>
    );
}

export default function Tasks({
    statuses,
    mine,
    team_tasks,
    waiting,
    members,
    departments = [],
    offers = [],
}: Props) {
    const errors = usePage().props.errors as Record<string, string | undefined>;
    const message =
        errors.status_id ??
        errors.assignees ??
        errors.decision ??
        errors.due_on;

    return (
        <>
            <Head title="My tasks" />
            <h1 className="text-3xl font-black">My tasks</h1>
            {message && <p className="mt-2 text-sm text-red-500">{message}</p>}

            {waiting.length > 0 && (
                <section className="mt-6">
                    <h2 className="mb-2 text-lg font-bold">
                        Waiting for your approval
                    </h2>
                    <ul className="space-y-2 text-sm">
                        {waiting.map((w) => (
                            <li
                                key={w.id}
                                className="neo-panel flex items-center gap-3 rounded-2xl p-4"
                            >
                                <span className="flex-1">
                                    {w.name} — {w.project}
                                </span>
                                {[true, false].map((approve) => (
                                    <button
                                        key={String(approve)}
                                        type="button"
                                        className={BUTTON}
                                        onClick={() =>
                                            post(
                                                `/staff/tasks/sub-projects/${w.id}/decision`,
                                                { approve },
                                            )
                                        }
                                    >
                                        {approve ? 'Approve' : 'Reject'}
                                    </button>
                                ))}
                            </li>
                        ))}
                    </ul>
                </section>
            )}

            {offers.length > 0 && (
                <section className="mt-6">
                    <h2 className="mb-2 text-lg font-bold">
                        Tasks offered to your department
                    </h2>
                    <ul className="space-y-2 text-sm">
                        {offers.map((o) => (
                            <li
                                key={o.id}
                                className="neo-panel flex flex-wrap items-center gap-3 rounded-2xl p-4"
                            >
                                <span className="flex-1">
                                    {o.task} ({o.project}) from {o.by}:{' '}
                                    {o.reason}
                                </span>
                                {[true, false].map((accept) => (
                                    <button
                                        key={String(accept)}
                                        type="button"
                                        className={BUTTON}
                                        onClick={() =>
                                            post(
                                                `/staff/tasks/transfers/${o.id}`,
                                                { accept },
                                            )
                                        }
                                    >
                                        {accept ? 'Take it' : 'Refuse'}
                                    </button>
                                ))}
                            </li>
                        ))}
                    </ul>
                </section>
            )}

            <ul className="portal-cols-2 mt-6 space-y-2">
                {mine.length === 0 && (
                    <li className="text-sm text-theme-muted">
                        No open tasks for you.
                    </li>
                )}
                {mine.map((t) => (
                    <TaskCard
                        key={t.id}
                        task={t}
                        statuses={statuses}
                        members={members}
                        leader={false}
                    />
                ))}
            </ul>

            {team_tasks.length > 0 && (
                <section className="mt-8">
                    <h2 className="mb-2 text-lg font-bold">
                        My department&apos;s tasks
                    </h2>
                    <ul className="portal-cols-2 space-y-2">
                        {team_tasks.map((t) => (
                            <TaskCard
                                key={t.id}
                                task={t}
                                statuses={statuses}
                                members={members}
                                leader
                                departments={departments}
                            />
                        ))}
                    </ul>
                </section>
            )}

            {members.length > 0 && (
                <section className="neo-panel mt-8 rounded-2xl p-6">
                    <h2 className="mb-1 text-lg font-bold">
                        My team&apos;s level and skills
                    </h2>
                    <p className="mb-2 text-xs text-theme-muted">
                        Level 1 is new, 5 is expert. Work templates use this to
                        pick people.
                    </p>
                    <ul className="space-y-2 text-sm">
                        {members.map((m) => (
                            <Member key={m.id} member={m} />
                        ))}
                    </ul>
                </section>
            )}
        </>
    );
}

Tasks.layout = (page: ReactNode) => <StaffLayout>{page}</StaffLayout>;
