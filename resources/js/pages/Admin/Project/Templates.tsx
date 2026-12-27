import type { ReactNode } from 'react';
import { Link, router, useForm, usePage } from '@inertiajs/react';
import { useState } from 'react';
import GlassSelect from '@/cms-glass/GlassSelect';
import { SaveAction } from '@/components/Admin/RowActions';
import AdminLayout from '@/components/Layout/AdminLayout';
import { askDelete } from '@/lib/ask';
import adminRoutes from '@/routes/admin';

const INPUT =
    'rounded-lg border border-white/8 bg-white/4 px-2 py-1.5 text-sm text-white outline-none focus:border-violet-500/50';
const CARD = 'rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-5';
const BUTTON =
    'rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-sm text-zinc-200 disabled:opacity-50';

interface Named {
    id: number | string;
    name: string;
}
interface Row {
    id: number;
    position: number;
    title: string;
    estimated_hours: string;
    due_offset_days: number | null;
    default_assignee_employee_id: number | null;
    depends_on_position: number | null;
}
interface Template {
    id: number;
    name: string;
    department_id: number;
    service_id: string | null;
    is_active: boolean;
    default_budget?: string | null;
    versions?: string[];
    milestones: {
        id: number;
        name: string;
        due_offset_days: number | null;
        client_facing: boolean;
    }[];
    tasks: Row[];
}
interface Props {
    templates: Template[];
    departments: Named[];
    services: Named[];
    employees: Named[];
}

const routes = adminRoutes.projects.templates;

function TemplateCard({
    template,
    departments,
    services,
    employees,
}: {
    template: Template;
    departments: Named[];
    services: Named[];
    employees: Named[];
}) {
    const [title, setTitle] = useState('');
    const [msName, setMsName] = useState('');
    const [msOffset, setMsOffset] = useState('');
    const [msClient, setMsClient] = useState(false);
    const [hours, setHours] = useState('4');
    const [offset, setOffset] = useState('');
    const [assignee, setAssignee] = useState('');
    const [after, setAfter] = useState('');
    const [auto, setAuto] = useState(false);
    const [minLevel, setMinLevel] = useState('');
    const save = (data: Record<string, string | boolean | null>) =>
        router.put(routes.update.url(template.id), data, {
            preserveScroll: true,
        });

    return (
        <div className={CARD}>
            <div className="flex flex-wrap items-center gap-3">
                <h3 className="font-bold text-white">{template.name}</h3>
                <span className="text-xs text-zinc-400">
                    {departments.find((d) => d.id === template.department_id)
                        ?.name ?? '?'}
                </span>
                <label className="flex min-w-0 flex-wrap items-center gap-2 text-sm text-zinc-300 md:ml-auto">
                    Fills in automatically for
                    <GlassSelect
                        value={template.service_id ?? ''}
                        onChange={(e) =>
                            save({ service_id: e.target.value || null })
                        }
                        className={INPUT}
                    >
                        <option value="">No service (apply by hand)</option>
                        {services.map((s) => (
                            <option key={s.id} value={s.id}>
                                {s.name}
                            </option>
                        ))}
                    </GlassSelect>
                </label>
                <label className="flex items-center gap-2 text-sm text-zinc-300">
                    <input
                        type="checkbox"
                        checked={template.is_active}
                        onChange={(e) => save({ is_active: e.target.checked })}
                    />
                    Published
                </label>
                <label className="flex items-center gap-2 text-sm text-zinc-300">
                    Budget
                    <input
                        type="number"
                        min="0"
                        defaultValue={template.default_budget ?? ''}
                        onBlur={(e) => {
                            if (
                                e.target.value !==
                                String(template.default_budget ?? '')
                            ) {
                                router.put(
                                    routes.update.url(template.id),
                                    {
                                        default_budget: e.target.value || null,
                                    },
                                    { preserveScroll: true },
                                );
                            }
                        }}
                        className={`${INPUT} w-28`}
                    />
                </label>
                <Link
                    href={routes.simulate.url(template.id)}
                    className="text-xs text-cyan-300"
                >
                    Trial run
                </Link>
                <button
                    type="button"
                    className="text-xs text-cyan-300"
                    onClick={() =>
                        router.post(
                            routes.duplicate.url(template.id),
                            {},
                            { preserveScroll: true },
                        )
                    }
                >
                    Duplicate
                </button>
                <button
                    type="button"
                    className="text-xs text-red-300"
                    onClick={async () =>
                        (await askDelete(template.name)) &&
                        router.delete(routes.destroy.url(template.id), {
                            preserveScroll: true,
                        })
                    }
                >
                    Delete
                </button>
            </div>

            {(template.versions?.length ?? 0) > 0 && (
                <p className="mt-2 text-xs text-zinc-500">
                    Published: {template.versions?.join(' · ')}
                </p>
            )}

            <ol className="mt-3 space-y-1 text-sm text-zinc-300">
                {template.tasks.map((row) => (
                    <li
                        key={row.id}
                        className="flex flex-wrap items-center gap-2"
                    >
                        <span className="w-6 text-zinc-500">
                            {row.position}.
                        </span>
                        <span className="min-w-0 flex-1 basis-[calc(100%-2.5rem)] sm:min-w-40 sm:basis-0">
                            {row.title}
                        </span>
                        <span className="flex-1 text-xs text-zinc-500 sm:flex-none">
                            {row.estimated_hours}h
                            {row.due_offset_days !== null &&
                                ` · due +${row.due_offset_days}d`}
                            {row.depends_on_position !== null &&
                                ` · after #${row.depends_on_position}`}
                            {row.default_assignee_employee_id !== null &&
                                ` · ${employees.find((e) => e.id === row.default_assignee_employee_id)?.name ?? ''}`}
                        </span>
                        <button
                            type="button"
                            className="text-xs text-red-300"
                            onClick={async () =>
                                (await askDelete(row.title, 'Remove')) &&
                                router.delete(
                                    routes.tasks.destroy.url({
                                        template: template.id,
                                        task: row.id,
                                    }),
                                    { preserveScroll: true },
                                )
                            }
                        >
                            Remove
                        </button>
                    </li>
                ))}
            </ol>

            <div className="mt-3 flex flex-wrap items-end gap-2">
                <input
                    aria-label={`New task in ${template.name}`}
                    placeholder="Task"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className={`${INPUT} min-w-40 flex-1`}
                />
                <input
                    aria-label="Hours"
                    type="number"
                    min="0.25"
                    step="0.25"
                    value={hours}
                    onChange={(e) => setHours(e.target.value)}
                    className={`${INPUT} w-20`}
                />
                <input
                    aria-label="Due after (days)"
                    placeholder="Due +days"
                    type="number"
                    min="0"
                    value={offset}
                    onChange={(e) => setOffset(e.target.value)}
                    className={`${INPUT} w-24`}
                />
                <GlassSelect
                    aria-label="Waits for task number"
                    value={after}
                    onChange={(e) => setAfter(e.target.value)}
                    className={INPUT}
                >
                    <option value="">Starts right away</option>
                    {template.tasks.map((row) => (
                        <option key={row.id} value={row.position}>
                            After #{row.position}
                        </option>
                    ))}
                </GlassSelect>
                <GlassSelect
                    aria-label="Default assignee"
                    value={assignee}
                    onChange={(e) => setAssignee(e.target.value)}
                    className={INPUT}
                >
                    <option value="">Team Leader assigns</option>
                    {employees.map((e) => (
                        <option key={e.id} value={e.id}>
                            {e.name}
                        </option>
                    ))}
                </GlassSelect>
                <label className="flex items-center gap-1 text-xs text-zinc-300">
                    <input
                        type="checkbox"
                        checked={auto}
                        onChange={(e) => setAuto(e.target.checked)}
                    />
                    Pick the least busy
                </label>
                {auto && (
                    <GlassSelect
                        aria-label="Lowest level"
                        value={minLevel}
                        onChange={(e) => setMinLevel(e.target.value)}
                        className={INPUT}
                    >
                        <option value="">Any level</option>
                        {[1, 2, 3, 4, 5].map((n) => (
                            <option key={n} value={n}>
                                Level {n} or higher
                            </option>
                        ))}
                    </GlassSelect>
                )}
                <button
                    type="button"
                    className={BUTTON}
                    disabled={!title}
                    onClick={() =>
                        router.post(
                            routes.tasks.store.url(template.id),
                            {
                                title,
                                estimated_hours: hours,
                                due_offset_days: offset || null,
                                default_assignee_employee_id: assignee || null,
                                depends_on_position: after || null,
                                auto_assign: auto,
                                min_level: minLevel || null,
                            },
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

            <h3 className="mt-5 text-xs tracking-wide text-zinc-400 uppercase">
                Milestones
            </h3>
            <ul className="mt-1 space-y-1 text-sm text-zinc-300">
                {template.milestones.map((m) => (
                    <li
                        key={m.id}
                        className="flex flex-wrap items-center gap-2"
                    >
                        <span className="min-w-0 flex-1 basis-full sm:min-w-40 sm:basis-0">
                            {m.name}
                        </span>
                        <span className="flex-1 text-xs text-zinc-500 sm:flex-none">
                            {m.due_offset_days !== null &&
                                `due +${m.due_offset_days}d`}
                            {m.client_facing && ' · client sees this'}
                        </span>
                        <button
                            type="button"
                            className="text-xs text-red-300"
                            onClick={async () =>
                                (await askDelete(m.name, 'Remove')) &&
                                router.delete(
                                    routes.milestones.destroy.url({
                                        template: template.id,
                                        milestone: m.id,
                                    }),
                                    { preserveScroll: true },
                                )
                            }
                        >
                            Remove
                        </button>
                    </li>
                ))}
            </ul>
            <div className="mt-2 flex flex-wrap items-end gap-2">
                <input
                    aria-label={`New milestone in ${template.name}`}
                    placeholder="Milestone"
                    value={msName}
                    onChange={(e) => setMsName(e.target.value)}
                    className={`${INPUT} min-w-40 flex-1`}
                />
                <input
                    aria-label="Due after days"
                    type="number"
                    min="0"
                    placeholder="Due +days"
                    value={msOffset}
                    onChange={(e) => setMsOffset(e.target.value)}
                    className={`${INPUT} w-28`}
                />
                <label className="flex items-center gap-1 text-sm text-zinc-300">
                    <input
                        type="checkbox"
                        checked={msClient}
                        onChange={(e) => setMsClient(e.target.checked)}
                    />
                    Client sees this
                </label>
                <button
                    type="button"
                    className={BUTTON}
                    disabled={!msName}
                    onClick={() =>
                        router.post(
                            routes.milestones.store.url(template.id),
                            {
                                name: msName,
                                due_offset_days: msOffset || null,
                                client_facing: msClient,
                            },
                            {
                                preserveScroll: true,
                                onSuccess: () => setMsName(''),
                            },
                        )
                    }
                >
                    Add milestone
                </button>
            </div>
        </div>
    );
}

export default function Templates({
    templates,
    departments,
    services,
    employees,
}: Props) {
    const publishError = (usePage().props.errors as Record<string, string>)
        .is_active;
    const form = useForm({ name: '', department_id: '', service_id: '' });

    return (
        <div className="mx-auto max-w-4xl space-y-5">
            {publishError && (
                <p className="text-sm text-red-400">{publishError}</p>
            )}
            <h1 className="text-2xl font-bold text-white">Work templates</h1>
            <p className="text-sm text-zinc-400">
                A template is one department&apos;s recipe: its tasks, hours,
                due dates, order and default people. Link it to a service and
                every new project for that service fills in by itself. Without a
                template, the project manager builds the work by hand.
            </p>

            {templates.map((t) => (
                <TemplateCard
                    key={t.id}
                    template={t}
                    departments={departments}
                    services={services}
                    employees={employees}
                />
            ))}

            <form
                onSubmit={(e) => {
                    e.preventDefault();
                    form.post(routes.store.url(), {
                        preserveScroll: true,
                        onSuccess: () => form.reset(),
                    });
                }}
                className={`${CARD} flex flex-wrap items-end gap-3`}
            >
                <label className="text-sm text-zinc-300">
                    New template (for example &quot;Video editing&quot;)
                    <input
                        value={form.data.name}
                        onChange={(e) => form.setData('name', e.target.value)}
                        className={`${INPUT} mt-1 block`}
                    />
                </label>
                <label className="text-sm text-zinc-300">
                    Department
                    <GlassSelect
                        value={form.data.department_id}
                        onChange={(e) =>
                            form.setData('department_id', e.target.value)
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
                <SaveAction
                    label="Create template"
                    disabled={
                        form.processing ||
                        !form.data.name ||
                        !form.data.department_id
                    }
                />
            </form>

            <Link
                href={adminRoutes.projects.index.url()}
                className="inline-block text-sm text-cyan-300"
            >
                ← Projects
            </Link>
        </div>
    );
}

Templates.layout = (page: ReactNode) => (
    <AdminLayout title="Templates">{page}</AdminLayout>
);
