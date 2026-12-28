import { router } from '@inertiajs/react';
import { useState } from 'react';
import GlassDate from '@/cms-glass/GlassDate';
import GlassSelect from '@/cms-glass/GlassSelect';
import { ask } from '@/lib/ask';
import adminRoutes from '@/routes/admin';

const routes = adminRoutes.projects.milestones;

const INPUT =
    'rounded-lg border border-white/8 bg-white/4 px-2 py-1.5 text-sm text-white outline-none focus:border-violet-500/50';
const CARD = 'rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-5';
const BUTTON =
    'rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-sm text-zinc-200 disabled:opacity-50';

export interface Milestone {
    id: string;
    sub_project_id: string | null;
    name: string;
    due_on: string | null;
    original_due_on: string | null;
    owner_employee_id: number | null;
    owner: string | null;
    client_facing: boolean;
    status: string;
    overdue: boolean;
    completed: string | null;
    can_complete: boolean;
    changes: string[];
}

interface Person {
    id: number;
    name: string;
}

function Row({
    m,
    employees,
    first,
    last,
}: {
    m: Milestone;
    employees: Person[];
    first: boolean;
    last: boolean;
}) {
    const [editing, setEditing] = useState(false);
    const [name, setName] = useState(m.name);
    const [due, setDue] = useState(m.due_on ?? '');
    const [owner, setOwner] = useState(String(m.owner_employee_id ?? ''));
    const [client, setClient] = useState(m.client_facing);
    const [reason, setReason] = useState('');
    const moving = due !== (m.due_on ?? '') && m.due_on !== null;
    const done = m.status === 'done';

    const save = () =>
        router.put(
            routes.update.url(m.id),
            {
                name,
                due_on: due || null,
                owner_employee_id: owner === '' ? null : Number(owner),
                client_facing: client,
                reason: reason || null,
            },
            { preserveScroll: true, onSuccess: () => setEditing(false) },
        );

    return (
        <li className="rounded-lg border border-white/8 bg-white/[0.03] p-3 text-sm">
            <div className="flex flex-wrap items-center gap-2">
                <span
                    className={`font-semibold ${done ? 'text-emerald-300 line-through' : 'text-white'}`}
                >
                    {m.name}
                </span>
                {m.client_facing && (
                    <span className="rounded bg-sky-500/15 px-1.5 py-0.5 text-xs text-sky-300">
                        Client sees this
                    </span>
                )}
                {m.overdue && (
                    <span className="rounded bg-red-500/15 px-1.5 py-0.5 text-xs text-red-300">
                        Overdue
                    </span>
                )}
                <span className="text-xs text-zinc-400">
                    {m.due_on ? `Due ${m.due_on}` : 'No date'}
                    {m.original_due_on && m.original_due_on !== m.due_on
                        ? ` (first date ${m.original_due_on})`
                        : ''}
                    {m.owner ? ` · ${m.owner}` : ''}
                    {m.completed ? ` · Done ${m.completed}` : ''}
                </span>
                <span className="ml-auto flex gap-1">
                    {m.can_complete && (
                        <button
                            type="button"
                            className={BUTTON}
                            onClick={() =>
                                router.post(
                                    routes.complete.url(m.id),
                                    { done: !done },
                                    { preserveScroll: true },
                                )
                            }
                        >
                            {done ? 'Reopen' : 'Mark done'}
                        </button>
                    )}
                    <button
                        type="button"
                        className={BUTTON}
                        disabled={first}
                        aria-label="Move up"
                        onClick={() =>
                            router.post(
                                routes.move.url(m.id),
                                { up: true },
                                { preserveScroll: true },
                            )
                        }
                    >
                        ↑
                    </button>
                    <button
                        type="button"
                        className={BUTTON}
                        disabled={last}
                        aria-label="Move down"
                        onClick={() =>
                            router.post(
                                routes.move.url(m.id),
                                { up: false },
                                { preserveScroll: true },
                            )
                        }
                    >
                        ↓
                    </button>
                    <button
                        type="button"
                        className={BUTTON}
                        onClick={() => setEditing(!editing)}
                    >
                        Edit
                    </button>
                    <button
                        type="button"
                        className={BUTTON}
                        onClick={async () =>
                            (await ask(`Remove "${m.name}"?`, {
                                yes: 'Remove',
                                danger: true,
                            })) &&
                            router.delete(routes.destroy.url(m.id), {
                                preserveScroll: true,
                            })
                        }
                    >
                        Remove
                    </button>
                </span>
            </div>
            {m.changes.length > 0 && (
                <ul className="mt-1 text-xs text-zinc-400">
                    {m.changes.map((c) => (
                        <li key={c}>Date moved {c}</li>
                    ))}
                </ul>
            )}
            {editing && (
                <div className="mt-3 flex flex-wrap items-end gap-2">
                    <input
                        className={INPUT}
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        aria-label="Milestone name"
                    />
                    <GlassDate
                        type="date"
                        className={INPUT}
                        value={due}
                        onChange={(e) => setDue(e.target.value)}
                        aria-label="Due date"
                    />
                    <GlassSelect
                        value={owner}
                        onChange={(e) => setOwner(e.target.value)}
                        aria-label="Owner"
                    >
                        <option value="">No owner</option>
                        {employees.map((p) => (
                            <option key={p.id} value={p.id}>
                                {p.name}
                            </option>
                        ))}
                    </GlassSelect>
                    <label className="flex items-center gap-1 text-zinc-300">
                        <input
                            type="checkbox"
                            checked={client}
                            onChange={(e) => setClient(e.target.checked)}
                        />
                        Client sees this
                    </label>
                    {moving && (
                        <input
                            aria-label="Why is the date moving?"
                            className={`${INPUT} min-w-60`}
                            placeholder="Why is the date moving?"
                            value={reason}
                            onChange={(e) => setReason(e.target.value)}
                        />
                    )}
                    <button type="button" className={BUTTON} onClick={save}>
                        Save
                    </button>
                </div>
            )}
        </li>
    );
}

export default function MilestonesPanel({
    projectId,
    milestones,
    subProjects,
    employees,
}: {
    projectId: string;
    milestones: Milestone[];
    subProjects: { id: string; name: string }[];
    employees: Person[];
}) {
    const [name, setName] = useState('');
    const [scope, setScope] = useState('');
    const [due, setDue] = useState('');
    const [owner, setOwner] = useState('');
    const [client, setClient] = useState(false);

    const groups = [
        { id: '', title: 'Whole project' },
        ...subProjects.map((s) => ({ id: s.id, title: s.name })),
    ];

    return (
        <div className={`${CARD} space-y-4`}>
            <h2 className="font-bold text-white">Milestones</h2>
            {groups.map((g) => {
                const rows = milestones.filter(
                    (m) => (m.sub_project_id ?? '') === g.id,
                );

                if (rows.length === 0) {
                    return null;
                }

                return (
                    <div key={g.id || 'whole'}>
                        <h3 className="mb-1 text-xs tracking-wide text-zinc-400 uppercase">
                            {g.title}
                        </h3>
                        <ul className="space-y-2">
                            {rows.map((m, i) => (
                                <Row
                                    key={m.id}
                                    m={m}
                                    employees={employees}
                                    first={i === 0}
                                    last={i === rows.length - 1}
                                />
                            ))}
                        </ul>
                    </div>
                );
            })}
            {milestones.length === 0 && (
                <p className="text-sm text-zinc-400">
                    No milestones yet. Add one, or apply a template that has
                    them.
                </p>
            )}
            <form
                className="flex flex-wrap items-end gap-2"
                onSubmit={(e) => {
                    e.preventDefault();
                    router.post(
                        routes.store.url(projectId),
                        {
                            name,
                            sub_project_id: scope || null,
                            due_on: due || null,
                            owner_employee_id:
                                owner === '' ? null : Number(owner),
                            client_facing: client,
                        },
                        {
                            preserveScroll: true,
                            onSuccess: () => {
                                setName('');
                                setDue('');
                            },
                        },
                    );
                }}
            >
                <input
                    aria-label="New milestone"
                    className={INPUT}
                    placeholder="New milestone"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                />
                <GlassSelect
                    value={scope}
                    onChange={(e) => setScope(e.target.value)}
                    aria-label="Belongs to"
                >
                    {groups.map((g) => (
                        <option key={g.id} value={g.id}>
                            {g.title}
                        </option>
                    ))}
                </GlassSelect>
                <GlassDate
                    type="date"
                    className={INPUT}
                    value={due}
                    onChange={(e) => setDue(e.target.value)}
                    aria-label="Due date"
                />
                <GlassSelect
                    value={owner}
                    onChange={(e) => setOwner(e.target.value)}
                    aria-label="Owner"
                >
                    <option value="">No owner</option>
                    {employees.map((p) => (
                        <option key={p.id} value={p.id}>
                            {p.name}
                        </option>
                    ))}
                </GlassSelect>
                <label className="flex items-center gap-1 text-sm text-zinc-300">
                    <input
                        type="checkbox"
                        checked={client}
                        onChange={(e) => setClient(e.target.checked)}
                    />
                    Client sees this
                </label>
                <button type="submit" className={BUTTON}>
                    Add milestone
                </button>
            </form>
        </div>
    );
}
