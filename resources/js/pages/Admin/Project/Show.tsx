import type { ReactNode } from 'react';
import { Link, router, useForm, usePage } from '@inertiajs/react';
import { useState } from 'react';
import AdminLayout from '@/components/Layout/AdminLayout';
import adminRoutes from '@/routes/admin';

const INPUT =
    'rounded-lg border border-white/8 bg-white/4 px-2 py-1.5 text-sm text-white outline-none focus:border-violet-500/50';
const CARD = 'rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-5';
const BUTTON =
    'rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-sm text-zinc-200 disabled:opacity-50';

interface Status {
    id: number;
    name: string;
    is_finished: boolean;
}
interface Person {
    id: number;
    name: string;
}
interface Task {
    id: string;
    title: string;
    status_id: number;
    estimated_hours: string;
    due_on: string | null;
    assignees: Person[];
}
interface Sub {
    id: string;
    name: string;
    department_id: number;
    approval: string;
    decided_by: string | null;
    can_decide: boolean;
    tasks: Task[];
}
interface Props {
    project: {
        id: string;
        reference: string;
        name: string;
        order: string;
        status_id: number;
        pm_employee_id: number | null;
        due_on: string | null;
        progress: number;
    };
    subProjects: Sub[];
    departments: Person[];
    employees: Person[];
    statuses: Status[];
}

const routes = adminRoutes.projects;
const go = (fn: () => void) => fn();

function TaskRow({
    task,
    statuses,
    employees,
}: {
    task: Task;
    statuses: Status[];
    employees: Person[];
}) {
    const mine = task.assignees.map((a) => a.id);

    return (
        <li className="flex flex-wrap items-center gap-2 border-t border-white/5 py-2 text-sm text-zinc-200">
            <span className="min-w-40 flex-1">
                {task.title}{' '}
                <span className="text-xs text-zinc-500">
                    {task.estimated_hours}h
                    {task.due_on && ` · due ${task.due_on}`}
                </span>
            </span>
            <select
                aria-label={`Status of ${task.title}`}
                value={task.status_id}
                onChange={(e) =>
                    router.put(
                        routes.tasks.update.url(task.id),
                        { status_id: Number(e.target.value) },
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
            </select>
            <select
                aria-label={`Add someone to ${task.title}`}
                value=""
                onChange={(e) =>
                    e.target.value &&
                    router.put(
                        routes.tasks.update.url(task.id),
                        { assignees: [...mine, Number(e.target.value)] },
                        { preserveScroll: true },
                    )
                }
                className={INPUT}
            >
                <option value="">+ Assign</option>
                {employees
                    .filter((e) => !mine.includes(e.id))
                    .map((e) => (
                        <option key={e.id} value={e.id}>
                            {e.name}
                        </option>
                    ))}
            </select>
            {task.assignees.map((a) => (
                <button
                    key={a.id}
                    type="button"
                    title="Remove"
                    className="rounded-full bg-violet-500/20 px-2 py-0.5 text-xs text-violet-200"
                    onClick={() =>
                        router.put(
                            routes.tasks.update.url(task.id),
                            { assignees: mine.filter((id) => id !== a.id) },
                            { preserveScroll: true },
                        )
                    }
                >
                    {a.name} ×
                </button>
            ))}
            <button
                type="button"
                className="text-xs text-red-300"
                onClick={() =>
                    go(() =>
                        router.delete(routes.tasks.destroy.url(task.id), {
                            preserveScroll: true,
                        }),
                    )
                }
            >
                Delete
            </button>
        </li>
    );
}

function SubProjectCard({
    sub,
    department,
    statuses,
    employees,
}: {
    sub: Sub;
    department: string;
    statuses: Status[];
    employees: Person[];
}) {
    const [title, setTitle] = useState('');
    const [hours, setHours] = useState('4');

    return (
        <div className={CARD}>
            <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-bold text-white">
                    {sub.name}{' '}
                    <span className="text-xs font-normal text-zinc-400">
                        {department}
                    </span>
                </h3>
                <span className="text-xs text-zinc-300 capitalize">
                    {sub.approval}
                    {sub.decided_by && ` by ${sub.decided_by}`}
                </span>
            </div>
            {sub.can_decide && (
                <div className="my-2 flex gap-2">
                    {[true, false].map((approve) => (
                        <button
                            key={String(approve)}
                            type="button"
                            className={BUTTON}
                            onClick={() =>
                                router.post(
                                    routes.subProjects.decide.url(sub.id),
                                    { approve },
                                    { preserveScroll: true },
                                )
                            }
                        >
                            {approve ? 'Approve' : 'Reject'}
                        </button>
                    ))}
                </div>
            )}
            {sub.approval === 'pending' && !sub.can_decide && (
                <p className="my-2 text-xs text-amber-300">
                    Waiting for the Team Leader. Work starts once approved.
                </p>
            )}
            <ul className="mt-2">
                {sub.tasks.map((t) => (
                    <TaskRow
                        key={t.id}
                        task={t}
                        statuses={statuses}
                        employees={employees}
                    />
                ))}
            </ul>
            {sub.approval !== 'rejected' && (
                <div className="mt-3 flex flex-wrap gap-2">
                    <input
                        aria-label={`New task in ${sub.name}`}
                        placeholder="New task"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        className={`${INPUT} min-w-40 flex-1`}
                    />
                    <input
                        aria-label="Estimated hours"
                        type="number"
                        min="0.25"
                        step="0.25"
                        value={hours}
                        onChange={(e) => setHours(e.target.value)}
                        className={`${INPUT} w-20`}
                    />
                    <button
                        type="button"
                        className={BUTTON}
                        disabled={!title}
                        onClick={() =>
                            router.post(
                                routes.tasks.store.url(sub.id),
                                { title, estimated_hours: hours },
                                {
                                    preserveScroll: true,
                                    onSuccess: () => setTitle(''),
                                },
                            )
                        }
                    >
                        Add task
                    </button>
                </div>
            )}
        </div>
    );
}

export default function ProjectShow({
    project,
    subProjects,
    departments,
    employees,
    statuses,
}: Props) {
    const sub = useForm({ name: '', department_id: '' });
    const errors = usePage().props.errors as Record<string, string | undefined>;
    const save = (data: Record<string, string | number | null>) =>
        router.put(routes.update.url(project.id), data, {
            preserveScroll: true,
        });

    return (
        <div className="mx-auto max-w-4xl space-y-5">
            <div>
                <p className="font-mono text-xs text-violet-300">
                    {project.reference} · order {project.order}
                </p>
                <h1 className="text-2xl font-bold text-white">
                    {project.name}
                </h1>
                <p className="text-sm text-zinc-400">
                    {project.progress}% of the estimated work is finished
                </p>
            </div>

            <div
                className={`${CARD} flex flex-wrap items-center gap-4 text-sm text-zinc-300`}
            >
                <label className="flex items-center gap-2">
                    Status
                    <select
                        value={project.status_id}
                        onChange={(e) =>
                            save({ status_id: Number(e.target.value) })
                        }
                        className={INPUT}
                    >
                        {statuses.map((s) => (
                            <option key={s.id} value={s.id}>
                                {s.name}
                            </option>
                        ))}
                    </select>
                </label>
                <label className="flex items-center gap-2">
                    Project manager
                    <select
                        value={project.pm_employee_id ?? ''}
                        onChange={(e) =>
                            save({ pm_employee_id: e.target.value || null })
                        }
                        className={INPUT}
                    >
                        <option value="">Not set</option>
                        {employees.map((e) => (
                            <option key={e.id} value={e.id}>
                                {e.name}
                            </option>
                        ))}
                    </select>
                </label>
                <label className="flex items-center gap-2">
                    Due
                    <input
                        type="date"
                        defaultValue={project.due_on ?? ''}
                        onBlur={(e) => save({ due_on: e.target.value || null })}
                        className={INPUT}
                    />
                </label>
            </div>

            {(errors.decision || errors.status_id || errors.assignees) && (
                <p className="text-sm text-red-400">
                    {errors.decision ?? errors.status_id ?? errors.assignees}
                </p>
            )}

            {subProjects.map((s) => (
                <SubProjectCard
                    key={s.id}
                    sub={s}
                    department={
                        departments.find((d) => d.id === s.department_id)
                            ?.name ?? '?'
                    }
                    statuses={statuses}
                    employees={employees}
                />
            ))}

            <form
                onSubmit={(e) => {
                    e.preventDefault();
                    sub.post(routes.subProjects.store.url(project.id), {
                        preserveScroll: true,
                        onSuccess: () => sub.reset(),
                    });
                }}
                className={`${CARD} flex flex-wrap items-end gap-3`}
            >
                <label className="text-sm text-zinc-300">
                    Sub-project (for example "Video editing")
                    <input
                        value={sub.data.name}
                        onChange={(e) => sub.setData('name', e.target.value)}
                        className={`${INPUT} mt-1 block`}
                    />
                </label>
                <label className="text-sm text-zinc-300">
                    Department
                    <select
                        value={sub.data.department_id}
                        onChange={(e) =>
                            sub.setData('department_id', e.target.value)
                        }
                        className={`${INPUT} mt-1 block`}
                    >
                        <option value="">Choose…</option>
                        {departments.map((d) => (
                            <option key={d.id} value={d.id}>
                                {d.name}
                            </option>
                        ))}
                    </select>
                </label>
                <button
                    type="submit"
                    className={BUTTON}
                    disabled={
                        sub.processing ||
                        !sub.data.name ||
                        !sub.data.department_id
                    }
                >
                    Add sub-project
                </button>
            </form>

            <Link
                href={routes.index.url()}
                className="inline-block text-sm text-cyan-300"
            >
                ← All projects
            </Link>
        </div>
    );
}

ProjectShow.layout = (page: ReactNode) => (
    <AdminLayout title="Project">{page}</AdminLayout>
);
