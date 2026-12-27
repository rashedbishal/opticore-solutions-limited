import type { Allocation } from '@/components/Projects/AllocationPanel';
import type { ClosureInfo } from '@/components/Projects/ClosureCard';
import type { Milestone } from '@/components/Projects/MilestonesPanel';
import type { RecoveryPlan } from '@/components/Projects/RecoveryPanel';
import type { RoomMessage } from '@/components/Projects/RoomPanel';
import type { ReactNode } from 'react';
import { Link, router, useForm, usePage } from '@inertiajs/react';
import { useState } from 'react';
import GlassSelect from '@/cms-glass/GlassSelect';
import HistoryLink from '@/components/Admin/HistoryLink';
import AdminLayout from '@/components/Layout/AdminLayout';
import AllocationPanel from '@/components/Projects/AllocationPanel';
import ClosureCard, { ClientWaitCard } from '@/components/Projects/ClosureCard';
import MilestonesPanel from '@/components/Projects/MilestonesPanel';
import RecoveryPanel from '@/components/Projects/RecoveryPanel';
import RoomPanel from '@/components/Projects/RoomPanel';
import { askDelete } from '@/lib/ask';
import { ask, askWhy } from '@/lib/ask';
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
    priority: string;
    original_due_on: string | null;
    due_moves: string[];
    assign_moves: string[];
    assignees: Person[];
    dependencies: { id: string; title: string; type: string }[];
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
interface Deliverable {
    id: string;
    name: string;
    sub_project_id: string | null;
    state: string;
    revisions: number;
    included_revisions?: number;
    extra_revisions?: string | null;
    versions: {
        id: string;
        version: number;
        file: string;
        uploaded_by: string | null;
        review: string;
        review_note: string | null;
        client_decision: string | null;
        client_note: string | null;
        revision_cause?: string | null;
        can_review: boolean;
    }[];
}

const STATE_LABELS: Record<string, string> = {
    needs_upload: 'Needs a file',
    in_review: 'With the Team Leader',
    awaiting_client: 'With the client',
    approved: 'Approved by the client',
    changes_requested: 'Client asked for changes',
};

function DeliverableCard({ item }: { item: Deliverable }) {
    const upload = useForm<{ file: File | null }>({ file: null });
    const link = useForm({ url: '', name: '' });
    const errors = upload.errors as Record<string, string | undefined>;
    const canUpload = ['needs_upload', 'changes_requested'].includes(
        item.state,
    );

    return (
        <div className={CARD}>
            <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-bold text-white">{item.name}</h3>
                <span className="text-xs text-zinc-300">
                    {STATE_LABELS[item.state]}
                    {item.revisions > 0 && ` · ${item.revisions} revision(s)`}
                </span>
            </div>
            <ul className="mt-2 space-y-2 text-sm text-zinc-300">
                {item.versions.map((v) => (
                    <li key={v.id} className="border-t border-white/5 pt-2">
                        <a
                            href={routes.versions.download.url(v.id)}
                            className="font-bold text-cyan-300"
                        >
                            v{v.version} {v.file}
                        </a>
                        <button
                            type="button"
                            className="ml-2 text-xs text-cyan-300"
                            onClick={() =>
                                router.post(
                                    `/admin/projects/deliverables/versions/${v.id}/share`,
                                    {},
                                    { preserveScroll: true },
                                )
                            }
                        >
                            Share for 30 minutes
                        </button>{' '}
                        <span className="text-xs text-zinc-500">
                            by {v.uploaded_by} · review: {v.review}
                            {v.review_note && ` (${v.review_note})`}
                            {v.client_decision &&
                                ` · client: ${v.client_decision.replace('_', ' ')}`}
                        </span>
                        {v.client_note && (
                            <p className="text-xs text-amber-300">
                                Client note: {v.client_note}
                            </p>
                        )}
                        {v.client_decision === 'changes_requested' && (
                            <label className="block text-xs">
                                Why was it sent back?{' '}
                                <GlassSelect
                                    value={v.revision_cause ?? ''}
                                    onChange={(e) =>
                                        router.put(
                                            routes.deliverables.cause.url(v.id),
                                            { cause: e.target.value },
                                            { preserveScroll: true },
                                        )
                                    }
                                    className="rounded border border-white/10 bg-transparent px-1"
                                >
                                    <option value="" disabled>
                                        Not decided
                                    </option>
                                    <option value="our_error">Our error</option>
                                    <option value="client_change">
                                        Client changed their mind
                                    </option>
                                </GlassSelect>
                            </label>
                        )}
                        {v.can_review && (
                            <span className="ml-2 inline-flex gap-2">
                                {[true, false].map((approve) => (
                                    <button
                                        key={String(approve)}
                                        type="button"
                                        className={BUTTON}
                                        onClick={() =>
                                            router.post(
                                                routes.versions.review.url(
                                                    v.id,
                                                ),
                                                { approve },
                                                { preserveScroll: true },
                                            )
                                        }
                                    >
                                        {approve
                                            ? 'Approve and release'
                                            : 'Reject'}
                                    </button>
                                ))}
                            </span>
                        )}
                    </li>
                ))}
            </ul>
            {item.revisions > (item.included_revisions ?? 2) && (
                <label className="mt-2 block text-xs text-amber-300">
                    More revisions than the {item.included_revisions ?? 2}{' '}
                    included. Extra ones are{' '}
                    <GlassSelect
                        value={item.extra_revisions ?? ''}
                        onChange={(e) =>
                            router.put(
                                routes.deliverables.revisions.url(item.id),
                                {
                                    included_revisions:
                                        item.included_revisions ?? 2,
                                    extra_revisions: e.target.value || null,
                                },
                                { preserveScroll: true },
                            )
                        }
                        className={INPUT}
                    >
                        <option value="">not decided</option>
                        <option value="free">free</option>
                        <option value="paid">
                            paid (add a quotation for them)
                        </option>
                    </GlassSelect>
                </label>
            )}
            {canUpload && (
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        upload.post(routes.deliverables.upload.url(item.id), {
                            preserveScroll: true,
                            forceFormData: true,
                            onSuccess: () => upload.reset(),
                        });
                    }}
                    className="mt-3 flex flex-wrap items-center gap-2"
                >
                    <input
                        type="file"
                        aria-label={`File for ${item.name}`}
                        onChange={(e) =>
                            upload.setData('file', e.target.files?.[0] ?? null)
                        }
                        className="text-sm text-zinc-300"
                    />
                    <button
                        type="submit"
                        className={BUTTON}
                        disabled={upload.processing || !upload.data.file}
                    >
                        Upload new version
                    </button>
                    {errors.file && (
                        <p className="w-full text-xs text-red-400">
                            {errors.file}
                        </p>
                    )}
                </form>
            )}
            {canUpload && (
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        link.post(
                            routes.deliverables.links.store.url(item.id),
                            {
                                preserveScroll: true,
                                onSuccess: () => link.reset(),
                            },
                        );
                    }}
                    className="mt-2 flex flex-wrap items-center gap-2"
                >
                    <input
                        type="url"
                        aria-label={`Link for ${item.name}`}
                        placeholder="Or a link (Drive, WeTransfer) for a very large file"
                        value={link.data.url}
                        onChange={(e) => link.setData('url', e.target.value)}
                        className={`${INPUT} min-w-60 flex-1`}
                    />
                    <input
                        aria-label="Name shown to the client"
                        placeholder="Name"
                        value={link.data.name}
                        onChange={(e) => link.setData('name', e.target.value)}
                        className={INPUT}
                    />
                    <button
                        type="submit"
                        className={BUTTON}
                        disabled={
                            link.processing || !link.data.url || !link.data.name
                        }
                    >
                        Add the link
                    </button>
                    {(link.errors.url || link.errors.name) && (
                        <p className="w-full text-xs text-red-400">
                            {link.errors.url ?? link.errors.name}
                        </p>
                    )}
                </form>
            )}
        </div>
    );
}

interface Hold {
    id: string;
    status: string;
    reason: string;
    requested_by: string | null;
    started_on: string | null;
    can_decide: boolean;
}

interface Money {
    budget: string | null;
    spent: string;
    over: boolean;
    waiting: {
        id: string;
        extra: string;
        reason: string;
        can_decide: boolean;
    } | null;
}

function BudgetCard({ projectId, money }: { projectId: string; money: Money }) {
    const [amount, setAmount] = useState('');
    const [reason, setReason] = useState('');
    const first = money.budget === null;
    const send = (url: string, data: Record<string, string | boolean>) =>
        router.post(url, data, { preserveScroll: true });

    return (
        <div className={`${CARD} space-y-2 text-sm text-zinc-300`}>
            <h2 className="font-bold text-white">Budget</h2>
            <p>
                {first ? 'No budget set.' : `Budget ${money.budget} BDT.`} Spent{' '}
                {money.spent} BDT (expenses and vendor bills).
                {money.over && (
                    <strong className="ml-2 text-red-400">Over budget</strong>
                )}
            </p>
            {money.waiting ? (
                <p>
                    Asking for {money.waiting.extra} BDT more:{' '}
                    {money.waiting.reason}
                    {money.waiting.can_decide &&
                        [true, false].map((approve) => (
                            <button
                                key={String(approve)}
                                type="button"
                                className={`${BUTTON} ml-2`}
                                onClick={() =>
                                    send(
                                        routes.budget.decide.url(
                                            money.waiting!.id,
                                        ),
                                        { approve },
                                    )
                                }
                            >
                                {approve ? 'Approve' : 'Reject'}
                            </button>
                        ))}
                </p>
            ) : (
                <div className="flex flex-wrap gap-2">
                    <input
                        aria-label={first ? 'Budget' : 'Extra budget'}
                        placeholder={first ? 'Budget' : 'Extra amount'}
                        type="number"
                        min="0"
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                        className={`${INPUT} w-36`}
                    />
                    {!first && (
                        <input
                            aria-label="Why more budget"
                            placeholder="Why"
                            value={reason}
                            onChange={(e) => setReason(e.target.value)}
                            className={`${INPUT} w-64`}
                        />
                    )}
                    <button
                        type="button"
                        className={BUTTON}
                        disabled={!amount || (!first && !reason)}
                        onClick={() =>
                            first
                                ? send(routes.budget.set.url(projectId), {
                                      budget: amount,
                                  })
                                : send(routes.budget.request.url(projectId), {
                                      extra: amount,
                                      reason,
                                  })
                        }
                    >
                        {first ? 'Set budget' : 'Ask for more'}
                    </button>
                </div>
            )}
        </div>
    );
}

interface Room {
    messages: RoomMessage[];
    members: { id: number; name: string }[];
    clients: { id: number; name: string }[];
}

interface Props {
    closure?: ClosureInfo | null;
    presales?: string | null;
    canTranslate?: boolean;
    risk?: {
        level: string;
        reasons: string[];
        can_explain?: boolean;
    };
    review?: { rating: number; comment: string | null } | null;
    deadlineRule?: string;
    clientWait?: {
        since: string | null;
        for: string | null;
        total_days: number;
    };
    room?: Room;
    money: Money | null;
    templates: { id: number; name: string }[];
    hold: Hold | null;
    milestones: Milestone[];
    allocation: Allocation | null;
    recovery: { can_write: boolean; plans: RecoveryPlan[] };
    project: {
        id: string;
        reference: string;
        name: string;
        order: string;
        status_id: number;
        pm_employee_id: number | null;
        due_on: string | null;
        original_due_on: string | null;
        due_moves: string[];
        pm_moves: string[];
        progress: number;
        delivered?: string | null;
    };
    subProjects: Sub[];
    deliverables: Deliverable[];
    departments: Person[];
    employees: Person[];
    statuses: Status[];
}

const routes = adminRoutes.projects;
const go = (fn: () => void) => fn();

const DEP_LABELS: Record<string, string> = {
    fs: 'can start after it finishes',
    ss: 'can start after it starts',
    ff: 'can finish after it finishes',
    sf: 'can finish after it starts',
};

function TaskRow({
    task,
    statuses,
    employees,
    others,
}: {
    task: Task;
    statuses: Status[];
    employees: Person[];
    others: { id: string; title: string }[];
}) {
    const mine = task.assignees.map((a) => a.id);
    const [depType, setDepType] = useState('fs');

    return (
        <li className="flex flex-wrap items-center gap-2 border-t border-white/5 py-2 text-sm text-zinc-200">
            <span className="min-w-40 flex-1">
                {task.title}{' '}
                <span className="text-xs text-zinc-500">
                    {task.estimated_hours}h
                    {task.due_on && ` · due ${task.due_on}`}
                    {task.original_due_on &&
                        task.original_due_on !== task.due_on &&
                        ` (first date ${task.original_due_on})`}
                </span>
                {task.assign_moves.length > 0 && (
                    <span className="block text-xs text-zinc-500">
                        {task.assign_moves.map((m) => (
                            <span key={m} className="block">
                                Reassigned {m}
                            </span>
                        ))}
                    </span>
                )}
                {task.due_moves.length > 0 && (
                    <span className="block text-xs text-zinc-500">
                        {task.due_moves.map((m) => (
                            <span key={m} className="block">
                                Moved {m}
                            </span>
                        ))}
                    </span>
                )}
            </span>
            <GlassSelect
                aria-label={`Priority of ${task.title}`}
                value={task.priority}
                onChange={(e) =>
                    router.put(
                        routes.tasks.update.url(task.id),
                        { priority: e.target.value },
                        { preserveScroll: true },
                    )
                }
                className={INPUT}
            >
                <option value="critical">Critical</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
            </GlassSelect>
            <GlassSelect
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
            </GlassSelect>
            <GlassSelect
                aria-label={`Add someone to ${task.title}`}
                value=""
                onChange={async (e) =>
                    e.target.value &&
                    router.put(
                        routes.tasks.update.url(task.id),
                        {
                            assignees: [...mine, Number(e.target.value)],
                            reason:
                                mine.length > 0 ? await askReason() : undefined,
                        },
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
            </GlassSelect>
            {task.assignees.map((a) => (
                <button
                    key={a.id}
                    type="button"
                    title="Remove"
                    className="rounded-full bg-violet-500/20 px-2 py-0.5 text-xs text-violet-200"
                    onClick={async () =>
                        router.put(
                            routes.tasks.update.url(task.id),
                            {
                                assignees: mine.filter((id) => id !== a.id),
                                reason: await askReason(),
                            },
                            { preserveScroll: true },
                        )
                    }
                >
                    {a.name} ×
                </button>
            ))}
            <GlassSelect
                aria-label={`Make ${task.title} wait for another task`}
                value=""
                onChange={(e) =>
                    e.target.value &&
                    router.put(
                        routes.tasks.update.url(task.id),
                        {
                            depends_on: e.target.value,
                            dependency_type: depType,
                        },
                        { preserveScroll: true },
                    )
                }
                className={INPUT}
            >
                <option value="">+ Waits for…</option>
                {others
                    .filter(
                        (o) =>
                            o.id !== task.id &&
                            !task.dependencies.some((d) => d.id === o.id),
                    )
                    .map((o) => (
                        <option key={o.id} value={o.id}>
                            {o.title}
                        </option>
                    ))}
            </GlassSelect>
            <GlassSelect
                aria-label="Kind of wait"
                value={depType}
                onChange={(e) => setDepType(e.target.value)}
                className={INPUT}
            >
                {Object.entries(DEP_LABELS).map(([key, label]) => (
                    <option key={key} value={key}>
                        {label}
                    </option>
                ))}
            </GlassSelect>
            {task.dependencies.map((d) => (
                <button
                    key={d.id}
                    type="button"
                    title="Remove"
                    className="w-full text-left text-xs text-amber-300"
                    onClick={() =>
                        router.put(
                            routes.tasks.update.url(task.id),
                            { remove_dependency: d.id },
                            { preserveScroll: true },
                        )
                    }
                >
                    Waits for "{d.title}" ({DEP_LABELS[d.type]}) ×
                </button>
            ))}
            <button
                type="button"
                className="text-xs text-red-300"
                onClick={async () =>
                    (await askDelete(task.title)) &&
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

const askReason = async () =>
    (await askWhy('Why is this changing?', {
        detail: 'Needed when someone already has it.',
        yes: 'Save',
        no: 'Skip',
    })) ?? undefined;

function SubProjectCard({
    sub,
    department,
    statuses,
    employees,
    others,
}: {
    sub: Sub;
    department: string;
    statuses: Status[];
    employees: Person[];
    others: { id: string; title: string }[];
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
                        others={others}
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

function RiskNote({
    projectId,
    risk,
}: {
    projectId: string;
    risk: { level: string; reasons: string[]; can_explain?: boolean };
}) {
    const [text, setText] = useState('');

    const explain = async () => {
        setText('…');
        const response = await fetch(
            `/admin/projects/${projectId}/risk-explanation`,
            {
                method: 'POST',
                headers: {
                    Accept: 'application/json',
                    'X-CSRF-TOKEN':
                        document.querySelector<HTMLMetaElement>(
                            'meta[name="csrf-token"]',
                        )?.content ?? '',
                },
            },
        );
        setText(
            response.ok
                ? ((await response.json()).text as string)
                : 'No explanation is available right now.',
        );
    };

    return (
        <div
            className={`rounded-xl border p-4 text-sm ${risk.level === 'high' ? 'border-red-500/40 text-red-300' : 'border-amber-500/40 text-amber-300'}`}
        >
            <p>
                {risk.level} risk: {risk.reasons.join(', ')}
            </p>
            {risk.can_explain && (
                <button
                    type="button"
                    onClick={() => void explain()}
                    className="mt-1 text-xs text-cyan-300"
                >
                    Explain in plain words
                </button>
            )}
            {text && <p className="mt-1 text-zinc-300">{text}</p>}
        </div>
    );
}

export default function ProjectShow({
    room,
    money,
    templates,
    hold,
    milestones,
    allocation,
    recovery,
    project,
    subProjects,
    deliverables,
    departments,
    employees,
    statuses,
    closure,
    presales,
    canTranslate,
    risk,
    review,
    deadlineRule,
    clientWait,
}: Props) {
    const holdForm = useForm({ reason: '' });
    const sub = useForm({ name: '', department_id: '' });
    const newFile = useForm({ name: '', sub_project_id: '' });
    const errors = usePage().props.errors as Record<string, string | undefined>;
    const [due, setDue] = useState(project.due_on ?? '');
    const [reason, setReason] = useState('');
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
                <div className="my-1 flex flex-wrap items-center gap-x-5 gap-y-1">
                    <HistoryLink type="project" id={project.id} />
                    <Link
                        href={routes.files.index.url(project.id)}
                        className="text-xs text-cyan-300"
                    >
                        Team files →
                    </Link>
                </div>
                <p className="text-sm text-zinc-400">
                    {project.progress}% of the estimated work is finished
                </p>
            </div>

            <div
                className={`${CARD} flex flex-wrap items-center gap-4 text-sm text-zinc-300`}
            >
                <label className="flex items-center gap-2">
                    Status
                    <GlassSelect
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
                    </GlassSelect>
                </label>
                <label className="flex items-center gap-2">
                    Project manager
                    <GlassSelect
                        value={project.pm_employee_id ?? ''}
                        onChange={async (e) =>
                            save({
                                pm_employee_id: e.target.value || null,
                                reason: project.pm_employee_id
                                    ? ((await askReason()) ?? null)
                                    : null,
                            })
                        }
                        className={INPUT}
                    >
                        <option value="">Not set</option>
                        {employees.map((e) => (
                            <option key={e.id} value={e.id}>
                                {e.name}
                            </option>
                        ))}
                    </GlassSelect>
                </label>
                <label className="flex items-center gap-2">
                    Due
                    <input
                        type="date"
                        value={due}
                        onChange={(e) => setDue(e.target.value)}
                        className={INPUT}
                    />
                </label>
                {due !== (project.due_on ?? '') && (
                    <span className="flex flex-wrap items-center gap-2">
                        {project.due_on && (
                            <input
                                aria-label="Why is the date moving?"
                                className={`${INPUT} min-w-56`}
                                placeholder="Why is the date moving?"
                                value={reason}
                                onChange={(e) => setReason(e.target.value)}
                            />
                        )}
                        <button
                            type="button"
                            className={BUTTON}
                            disabled={!!project.due_on && reason.trim() === ''}
                            onClick={() => {
                                save({ due_on: due || null, reason });
                                setReason('');
                            }}
                        >
                            Save date
                        </button>
                    </span>
                )}
                {project.original_due_on &&
                    project.original_due_on !== project.due_on && (
                        <span className="text-xs text-zinc-400">
                            First date {project.original_due_on}
                        </span>
                    )}
            </div>

            {project.pm_moves.length > 0 && (
                <ul className="text-xs text-zinc-400">
                    {project.pm_moves.map((m) => (
                        <li key={m}>Project manager changed {m}</li>
                    ))}
                </ul>
            )}
            {project.due_moves.length > 0 && (
                <ul className="text-xs text-zinc-400">
                    {project.due_moves.map((m) => (
                        <li key={m}>Project date moved {m}</li>
                    ))}
                </ul>
            )}

            {money && <BudgetCard projectId={project.id} money={money} />}
            <label className="flex flex-wrap items-center gap-2 text-sm text-zinc-300">
                Who can change the due date
                <GlassSelect
                    value={deadlineRule ?? 'anyone'}
                    onChange={(e) =>
                        router.put(
                            routes.update.url(project.id),
                            { deadline_rule: e.target.value },
                            { preserveScroll: true },
                        )
                    }
                    className={INPUT}
                >
                    <option value="anyone">Anyone with access</option>
                    <option value="pm">Project manager or Super Admin</option>
                    <option value="super_admin">Super Admin only</option>
                </GlassSelect>
            </label>
            {risk && risk.reasons.length > 0 && (
                <RiskNote projectId={project.id} risk={risk} />
            )}
            {review && (
                <p className="text-sm text-emerald-400">
                    Client review: {review.rating} of 5
                    {review.comment && ` · ${review.comment}`}
                </p>
            )}
            {clientWait && (
                <ClientWaitCard projectId={project.id} wait={clientWait} />
            )}
            {closure && (
                <ClosureCard projectId={project.id} closure={closure} />
            )}

            <div className={CARD}>
                <h2 className="mb-2 font-bold text-white">Hold</h2>
                {hold ? (
                    <div className="space-y-2 text-sm text-zinc-300">
                        <p>
                            {hold.status === 'requested'
                                ? `Hold requested by ${hold.requested_by}, waiting for a Super Admin`
                                : `On hold since ${hold.started_on}`}
                            : {hold.reason}
                        </p>
                        {hold.can_decide &&
                            [true, false].map((approve) => (
                                <button
                                    key={String(approve)}
                                    type="button"
                                    className={`${BUTTON} mr-2`}
                                    onClick={() =>
                                        router.post(
                                            routes.hold.decide.url(hold.id),
                                            { approve },
                                            { preserveScroll: true },
                                        )
                                    }
                                >
                                    {approve ? 'Approve hold' : 'Reject hold'}
                                </button>
                            ))}
                        {hold.status === 'active' && (
                            <button
                                type="button"
                                className={BUTTON}
                                onClick={() =>
                                    router.post(
                                        routes.hold.end.url(hold.id),
                                        {},
                                        { preserveScroll: true },
                                    )
                                }
                            >
                                End hold (deadlines move later)
                            </button>
                        )}
                    </div>
                ) : (
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            holdForm.post(routes.hold.request.url(project.id), {
                                preserveScroll: true,
                                onSuccess: () => holdForm.reset(),
                            });
                        }}
                        className="flex flex-wrap items-end gap-3"
                    >
                        <label className="max-w-full min-w-0 text-sm text-zinc-300">
                            Why pause this project?
                            <input
                                value={holdForm.data.reason}
                                onChange={(e) =>
                                    holdForm.setData('reason', e.target.value)
                                }
                                className={`${INPUT} mt-1 block w-72 max-w-full`}
                            />
                        </label>
                        <button
                            type="submit"
                            className={BUTTON}
                            disabled={
                                holdForm.processing || !holdForm.data.reason
                            }
                        >
                            Ask for a hold
                        </button>
                    </form>
                )}
            </div>

            {[
                errors.decision,
                errors.hold,
                errors.budget,
                errors.extra,
                errors.status_id,
                errors.assignees,
                errors.review,
                errors.dependency,
            ]
                .filter(Boolean)
                .map((message) => (
                    <p key={message} className="text-sm text-red-400">
                        {message}
                    </p>
                ))}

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
                    others={subProjects.flatMap((x) => x.tasks)}
                />
            ))}

            {allocation && (
                <AllocationPanel
                    projectId={project.id}
                    allocation={allocation}
                    subProjects={subProjects}
                />
            )}

            <RecoveryPanel
                projectId={project.id}
                canWrite={recovery.can_write}
                plans={recovery.plans}
                employees={employees}
            />

            <MilestonesPanel
                projectId={project.id}
                milestones={milestones}
                subProjects={subProjects}
                employees={employees}
            />

            {templates.length > 0 && (
                <div
                    className={`${CARD} flex flex-wrap items-center gap-3 text-sm text-zinc-300`}
                >
                    <label className="flex items-center gap-2">
                        Add work from a template
                        <GlassSelect
                            value=""
                            onChange={(e) =>
                                e.target.value &&
                                router.post(
                                    routes.templates.apply.url(project.id),
                                    { template_id: Number(e.target.value) },
                                    { preserveScroll: true },
                                )
                            }
                            className={INPUT}
                        >
                            <option value="">Choose a template…</option>
                            {templates.map((t) => (
                                <option key={t.id} value={t.id}>
                                    {t.name}
                                </option>
                            ))}
                        </GlassSelect>
                    </label>
                </div>
            )}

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
                    <GlassSelect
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
                    </GlassSelect>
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

            <h2 className="pt-2 text-lg font-bold text-white">
                Files for the client
            </h2>
            {deliverables.map((d) => (
                <DeliverableCard key={d.id} item={d} />
            ))}
            <form
                onSubmit={(e) => {
                    e.preventDefault();
                    newFile.post(routes.deliverables.store.url(project.id), {
                        preserveScroll: true,
                        onSuccess: () => newFile.reset(),
                    });
                }}
                className={`${CARD} flex flex-wrap items-end gap-3`}
            >
                <label className="text-sm text-zinc-300">
                    New file the client is owed (for example "Final video")
                    <input
                        value={newFile.data.name}
                        onChange={(e) =>
                            newFile.setData('name', e.target.value)
                        }
                        className={`${INPUT} mt-1 block`}
                    />
                </label>
                <label className="text-sm text-zinc-300">
                    Belongs to
                    <GlassSelect
                        value={newFile.data.sub_project_id}
                        onChange={(e) =>
                            newFile.setData('sub_project_id', e.target.value)
                        }
                        className={`${INPUT} mt-1 block`}
                    >
                        <option value="">No sub-project</option>
                        {subProjects.map((s) => (
                            <option key={s.id} value={s.id}>
                                {s.name}
                            </option>
                        ))}
                    </GlassSelect>
                </label>
                <button
                    type="submit"
                    className={BUTTON}
                    disabled={newFile.processing || !newFile.data.name}
                >
                    Add file
                </button>
            </form>

            <div
                className={`${CARD} flex flex-wrap items-center gap-3 text-sm text-zinc-300`}
            >
                {'delivered' in project && project.delivered ? (
                    <span className="text-emerald-400">
                        Delivered on {project.delivered}
                    </span>
                ) : (
                    <button
                        type="button"
                        className={BUTTON}
                        onClick={async () =>
                            (await ask('Mark this project as delivered?', {
                                yes: 'Mark as delivered',
                            })) &&
                            router.post(
                                routes.delivered.url(project.id),
                                {},
                                { preserveScroll: true },
                            )
                        }
                    >
                        Mark as delivered
                    </button>
                )}
                {errors.delivered && (
                    <span className="text-red-400">{errors.delivered}</span>
                )}
            </div>

            {room && (
                <div className={`${CARD} space-y-3`}>
                    <h2 className="font-bold text-white">Project room</h2>
                    <div className="flex flex-wrap items-center gap-2 text-sm text-zinc-300">
                        {room.members.map((m) => (
                            <button
                                key={m.id}
                                type="button"
                                title="Remove"
                                className="rounded-full bg-violet-500/20 px-3 py-0.5 text-xs"
                                onClick={async () =>
                                    (await askDelete(m.name, 'Remove')) &&
                                    router.delete(
                                        routes.roomMembers.destroy.url({
                                            project: project.id,
                                            member: m.id,
                                        }),
                                        { preserveScroll: true },
                                    )
                                }
                            >
                                {m.name} ×
                            </button>
                        ))}
                        <GlassSelect
                            aria-label="Add to the room"
                            value=""
                            onChange={(e) => {
                                const [kind, id] = e.target.value.split(':');

                                if (id) {
                                    router.post(
                                        routes.roomMembers.store.url(
                                            project.id,
                                        ),
                                        { [kind]: Number(id) },
                                        { preserveScroll: true },
                                    );
                                }
                            }}
                            className={INPUT}
                        >
                            <option value="">+ Add a person…</option>
                            {employees.map((e) => (
                                <option
                                    key={e.id}
                                    value={`employee_id:${e.id}`}
                                >
                                    {e.name}
                                </option>
                            ))}
                            {room.clients.map((c) => (
                                <option
                                    key={`c${c.id}`}
                                    value={`user_id:${c.id}`}
                                >
                                    {c.name} (client)
                                </option>
                            ))}
                        </GlassSelect>
                    </div>
                    {presales && (
                        <a href={presales} className="text-sm text-cyan-300">
                            Chat with this client from before the order →
                        </a>
                    )}
                    <RoomPanel
                        staff
                        messages={room.messages}
                        threads={subProjects}
                        postUrl={routes.messages.store.url(project.id)}
                        fileUrl={(id) => routes.messages.file.url(id)}
                        translateUrl={
                            canTranslate
                                ? (id) =>
                                      `/admin/projects/messages/${id}/translate`
                                : undefined
                        }
                    />
                </div>
            )}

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
