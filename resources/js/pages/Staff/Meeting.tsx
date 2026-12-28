import type { ReactNode } from 'react';
import { Head, router, usePage } from '@inertiajs/react';
import { useState } from 'react';
import { QUIET, QUIET_DANGER } from '@/cms-glass/buttons';
import GlassDate from '@/cms-glass/GlassDate';
import GlassSelect from '@/cms-glass/GlassSelect';
import StaffLayout from '@/components/Layout/StaffLayout';
import { ask } from '@/lib/ask';

interface Props {
    meeting: {
        id: string;
        title: string;
        agenda: string | null;
        when: string;
        duration: number;
        location: string | null;
        link: string | null;
        organizer: string;
        status: string;
        repeats?: boolean;
        minutes: string | null;
    };
    is_organizer: boolean;
    my_response: string | null;
    attendees: { name: string; response: string }[];
    actions: {
        id: number;
        title: string;
        assignee: string | null;
        due_on: string | null;
        is_task: boolean;
        done: boolean;
    }[];
    employees: { id: number; name: string }[];
    sub_projects: { id: string; name: string }[];
}

const INPUT =
    'rounded-xl border border-theme bg-theme-surface px-3 py-2 text-sm';
const BUTTON = 'rounded-lg border border-theme px-3 py-1 text-xs font-bold';

export default function StaffMeeting({
    meeting,
    is_organizer,
    my_response,
    attendees,
    actions,
    employees,
    sub_projects,
}: Props) {
    const base = `/staff/meetings/${meeting.id}`;
    const [minutes, setMinutes] = useState(meeting.minutes ?? '');
    const [title, setTitle] = useState('');
    const [assignee, setAssignee] = useState('');
    const [due, setDue] = useState('');
    const errors = usePage().props.errors as Record<string, string | undefined>;
    const post = (url: string, data: Record<string, string | null> = {}) =>
        router.post(url, data, { preserveScroll: true });

    return (
        <>
            <Head title={meeting.title} />
            <h1 className="text-3xl font-black">{meeting.title}</h1>
            <p className="mt-1 text-sm">
                {meeting.when} (Dhaka time) · {meeting.duration} min · called by{' '}
                {meeting.organizer}
                {meeting.location && ` · ${meeting.location}`}
            </p>
            {meeting.link && (
                <a
                    href={meeting.link}
                    target="_blank"
                    rel="noreferrer"
                    className={QUIET}
                >
                    Join link
                </a>
            )}
            {meeting.agenda && (
                <p className="mt-3 text-sm whitespace-pre-line">
                    {meeting.agenda}
                </p>
            )}
            {meeting.status === 'cancelled' && (
                <p className="mt-3 font-bold text-red-500">
                    This meeting was cancelled.
                </p>
            )}

            {meeting.status === 'scheduled' && (
                <p className="mt-4 flex items-center gap-2 text-sm">
                    Will you come?
                    {(['yes', 'no'] as const).map((response) => (
                        <button
                            key={response}
                            type="button"
                            aria-pressed={my_response === response}
                            className={`${BUTTON} ${my_response === response ? 'bg-foreground text-background' : ''}`}
                            onClick={() =>
                                post(`${base}/response`, { response })
                            }
                        >
                            {response === 'yes' ? 'Yes' : 'No'}
                        </button>
                    ))}
                    {is_organizer && meeting.repeats && (
                        <button
                            type="button"
                            className={`${QUIET_DANGER} ml-auto`}
                            onClick={async () =>
                                (await ask(
                                    'Cancel this and all later meetings?',
                                    {
                                        yes: 'Cancel meetings',
                                        no: 'Keep them',
                                        danger: true,
                                    },
                                )) &&
                                router.post(`${base}/cancel`, {
                                    and_later: true,
                                })
                            }
                        >
                            Cancel this and later
                        </button>
                    )}
                    {is_organizer && (
                        <button
                            type="button"
                            className={`${QUIET_DANGER} ml-auto`}
                            onClick={async () =>
                                (await ask('Cancel this meeting?', {
                                    yes: 'Cancel meeting',
                                    no: 'Keep it',
                                    danger: true,
                                })) && post(`${base}/cancel`)
                            }
                        >
                            Cancel meeting
                        </button>
                    )}
                </p>
            )}

            {/* the wide column: people beside the notes, the action items below */}
            <div className="portal-split">
                <section className="neo-panel mt-8 rounded-2xl p-6">
                    <h2 className="mb-1 text-lg font-bold">People</h2>
                    <ul className="text-sm">
                        {attendees.map((a) => (
                            <li key={a.name}>
                                {a.name}{' '}
                                <span className="text-xs text-theme-muted">
                                    {a.response}
                                </span>
                            </li>
                        ))}
                    </ul>
                </section>

                <section className="neo-panel mt-8 rounded-2xl p-6">
                    <h2 className="mb-1 text-lg font-bold">Notes</h2>
                    {is_organizer ? (
                        <>
                            <textarea
                                aria-label="Meeting notes"
                                rows={5}
                                value={minutes}
                                onChange={(e) => setMinutes(e.target.value)}
                                className={`${INPUT} w-full`}
                            />
                            <button
                                type="button"
                                className={`${BUTTON} mt-2`}
                                onClick={() =>
                                    router.put(
                                        `${base}/minutes`,
                                        { minutes },
                                        { preserveScroll: true },
                                    )
                                }
                            >
                                Save notes
                            </button>
                        </>
                    ) : (
                        <p className="text-sm whitespace-pre-line">
                            {meeting.minutes ?? 'No notes yet.'}
                        </p>
                    )}
                </section>
            </div>

            <section className="neo-panel mt-8 rounded-2xl p-6">
                <h2 className="mb-1 text-lg font-bold">Action items</h2>
                <ul className="space-y-2 text-sm">
                    {actions.map((a) => (
                        <li
                            key={a.id}
                            className="flex flex-wrap items-center gap-2"
                        >
                            <input
                                type="checkbox"
                                aria-label={`${a.title} done`}
                                checked={a.done}
                                onChange={() =>
                                    post(`${base}/actions/${a.id}/toggle`)
                                }
                            />
                            <span
                                className={a.done ? 'line-through' : undefined}
                            >
                                {a.title}
                            </span>
                            <span className="text-xs text-theme-muted">
                                {a.assignee}
                                {a.due_on && ` · due ${a.due_on}`}
                                {a.is_task && ' · on the project'}
                            </span>
                            {is_organizer &&
                                !a.is_task &&
                                sub_projects.length > 0 && (
                                    <GlassSelect
                                        aria-label={`Make ${a.title} a project task`}
                                        value=""
                                        onChange={(e) =>
                                            e.target.value &&
                                            post(
                                                `${base}/actions/${a.id}/task`,
                                                {
                                                    sub_project_id:
                                                        e.target.value,
                                                },
                                            )
                                        }
                                        className={INPUT}
                                    >
                                        <option value="">
                                            Make it a task in…
                                        </option>
                                        {sub_projects.map((s) => (
                                            <option key={s.id} value={s.id}>
                                                {s.name}
                                            </option>
                                        ))}
                                    </GlassSelect>
                                )}
                        </li>
                    ))}
                </ul>
                {errors.sub_project_id && (
                    <p className="text-xs text-red-500">
                        {errors.sub_project_id}
                    </p>
                )}
                {is_organizer && (
                    <div className="mt-3 flex flex-wrap gap-2">
                        <input
                            aria-label="New action item"
                            placeholder="What needs doing"
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            className={`${INPUT} flex-1`}
                        />
                        <GlassSelect
                            aria-label="Who does it"
                            value={assignee}
                            onChange={(e) => setAssignee(e.target.value)}
                            className={INPUT}
                        >
                            <option value="">Who?</option>
                            {employees.map((p) => (
                                <option key={p.id} value={p.id}>
                                    {p.name}
                                </option>
                            ))}
                        </GlassSelect>
                        <GlassDate
                            aria-label="Due date"
                            type="date"
                            value={due}
                            onChange={(e) => setDue(e.target.value)}
                            className={INPUT}
                        />
                        <button
                            type="button"
                            className={BUTTON}
                            disabled={!title}
                            onClick={() =>
                                router.post(
                                    `${base}/actions`,
                                    {
                                        title,
                                        assignee_employee_id: assignee || null,
                                        due_on: due || null,
                                    },
                                    {
                                        preserveScroll: true,
                                        onSuccess: () => setTitle(''),
                                    },
                                )
                            }
                        >
                            Add
                        </button>
                    </div>
                )}
            </section>
        </>
    );
}

StaffMeeting.layout = (page: ReactNode) => <StaffLayout>{page}</StaffLayout>;
