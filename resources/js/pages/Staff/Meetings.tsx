import type { ReactNode } from 'react';
import { Head, Link, useForm, usePage } from '@inertiajs/react';
import GlassDate from '@/cms-glass/GlassDate';
import GlassSelect from '@/cms-glass/GlassSelect';
import StaffLayout from '@/components/Layout/StaffLayout';

interface Row {
    id: string;
    title: string;
    when: string;
    organizer: string;
    status: string;
}

interface Person {
    id: number;
    name: string;
}

interface Props {
    upcoming: Row[];
    past: Row[];
    employees: Person[];
    projects: { id: string; name: string; clients: Person[] }[];
}

const INPUT =
    'w-full rounded-xl border border-theme bg-theme-surface px-3 py-2 text-sm';

function List({ title, rows }: { title: string; rows: Row[] }) {
    return (
        <section className="neo-panel mt-6 rounded-2xl p-6">
            <h2 className="mb-2 text-lg font-bold">{title}</h2>
            {rows.length === 0 ? (
                <p className="text-sm text-theme-muted">None.</p>
            ) : (
                <ul className="space-y-1 text-sm">
                    {rows.map((m) => (
                        <li key={m.id}>
                            <Link
                                href={`/staff/meetings/${m.id}`}
                                className="font-bold text-cyan-700 dark:text-cyan-400"
                            >
                                {m.title}
                            </Link>{' '}
                            · {m.when} · {m.organizer}
                            {m.status === 'cancelled' && (
                                <span className="ml-2 text-red-500">
                                    cancelled
                                </span>
                            )}
                        </li>
                    ))}
                </ul>
            )}
        </section>
    );
}

export default function StaffMeetings({
    upcoming,
    past,
    employees,
    projects,
}: Props) {
    const form = useForm({
        title: '',
        agenda: '',
        starts_at: '',
        duration_minutes: '30',
        location: '',
        link: '',
        project_id: '',
        repeat: '',
        times: '4',
        employee_ids: [] as number[],
        user_ids: [] as number[],
    });
    const errors = usePage().props.errors as Record<string, string | undefined>;
    const clients =
        projects.find((p) => p.id === form.data.project_id)?.clients ?? [];
    const toggle = (field: 'employee_ids' | 'user_ids', id: number) =>
        form.setData(
            field,
            form.data[field].includes(id)
                ? form.data[field].filter((x) => x !== id)
                : [...form.data[field], id],
        );
    const text = (
        id: 'title' | 'location' | 'link' | 'starts_at' | 'duration_minutes',
        label: string,
        type = 'text',
    ) => (
        <div>
            <label htmlFor={id} className="mb-1 block text-xs font-bold">
                {label}
            </label>
            <GlassDate
                id={id}
                type={type}
                value={form.data[id]}
                onChange={(e) => form.setData(id, e.target.value)}
                className={INPUT}
            />
            {errors[id] && (
                <p className="mt-1 text-xs text-red-500">{errors[id]}</p>
            )}
        </div>
    );

    return (
        <>
            <Head title="Meetings" />
            <h1 className="text-3xl font-black">Meetings</h1>
            {/* the wide column: the form on the left, coming up and earlier on the right */}
            <div className="portal-split portal-split-wide">
                <List title="Coming up" rows={upcoming} />

                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        form.post('/staff/meetings');
                    }}
                    className="portal-lead neo-panel mt-8 space-y-3 rounded-2xl p-6"
                >
                    <h2 className="text-lg font-bold">Set up a meeting</h2>
                    {text('title', 'Title')}
                    <div className="grid gap-3 sm:grid-cols-2">
                        {text(
                            'starts_at',
                            'When (Dhaka time)',
                            'datetime-local',
                        )}
                        {text('duration_minutes', 'Minutes', 'number')}
                        {text('location', 'Place (optional)')}
                        {text('link', 'Video link (optional)', 'url')}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                        <label htmlFor="repeat" className="text-xs font-bold">
                            Repeats
                        </label>
                        <GlassSelect
                            id="repeat"
                            value={form.data.repeat}
                            onChange={(e) =>
                                form.setData('repeat', e.target.value)
                            }
                            className="rounded-xl border border-theme bg-theme-surface px-3 py-2"
                        >
                            <option value="">No</option>
                            <option value="weekly">Every week</option>
                            <option value="fortnightly">Every two weeks</option>
                            <option value="monthly">Every month</option>
                        </GlassSelect>
                        {form.data.repeat && (
                            <label>
                                <input
                                    type="number"
                                    min={2}
                                    max={26}
                                    value={form.data.times}
                                    onChange={(e) =>
                                        form.setData('times', e.target.value)
                                    }
                                    className="w-20 rounded-xl border border-theme bg-theme-surface px-3 py-2"
                                />{' '}
                                times
                            </label>
                        )}
                    </div>
                    <div>
                        <label
                            htmlFor="agenda"
                            className="mb-1 block text-xs font-bold"
                        >
                            What it is about
                        </label>
                        <textarea
                            id="agenda"
                            rows={3}
                            value={form.data.agenda}
                            onChange={(e) =>
                                form.setData('agenda', e.target.value)
                            }
                            className={INPUT}
                        />
                    </div>
                    <fieldset>
                        <legend className="mb-1 text-xs font-bold">
                            Invite colleagues
                        </legend>
                        <div className="flex max-h-40 flex-wrap gap-x-4 gap-y-1 overflow-y-auto text-sm">
                            {employees.map((p) => (
                                <label
                                    key={p.id}
                                    className="flex items-center gap-1"
                                >
                                    <input
                                        type="checkbox"
                                        checked={form.data.employee_ids.includes(
                                            p.id,
                                        )}
                                        onChange={() =>
                                            toggle('employee_ids', p.id)
                                        }
                                    />
                                    {p.name}
                                </label>
                            ))}
                        </div>
                    </fieldset>
                    {projects.length > 0 && (
                        <div>
                            <label
                                htmlFor="project"
                                className="mb-1 block text-xs font-bold"
                            >
                                About a project? (needed to invite the client)
                            </label>
                            <GlassSelect
                                id="project"
                                value={form.data.project_id}
                                onChange={(e) =>
                                    form.setData((data) => ({
                                        ...data,
                                        project_id: e.target.value,
                                        user_ids: [],
                                    }))
                                }
                                className={INPUT}
                            >
                                <option value="">No</option>
                                {projects.map((p) => (
                                    <option key={p.id} value={p.id}>
                                        {p.name}
                                    </option>
                                ))}
                            </GlassSelect>
                            <div className="mt-2 flex flex-wrap gap-4 text-sm">
                                {clients.map((c) => (
                                    <label
                                        key={c.id}
                                        className="flex items-center gap-1"
                                    >
                                        <input
                                            type="checkbox"
                                            checked={form.data.user_ids.includes(
                                                c.id,
                                            )}
                                            onChange={() =>
                                                toggle('user_ids', c.id)
                                            }
                                        />
                                        {c.name} (client)
                                    </label>
                                ))}
                            </div>
                        </div>
                    )}
                    <button
                        type="submit"
                        disabled={
                            form.processing ||
                            !form.data.title ||
                            !form.data.starts_at
                        }
                        className="rounded-xl bg-foreground px-5 py-2 text-xs font-black tracking-widest text-background uppercase disabled:opacity-50"
                    >
                        Send invitations
                    </button>
                </form>

                <List title="Earlier" rows={past} />
            </div>
        </>
    );
}

StaffMeetings.layout = (page: ReactNode) => <StaffLayout>{page}</StaffLayout>;
