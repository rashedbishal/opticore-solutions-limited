import type { Layout } from '@/components/Staff/Widgets';
import type { ReactNode } from 'react';
import { Head, Link, router, useForm } from '@inertiajs/react';
import StaffLayout from '@/components/Layout/StaffLayout';
import Widgets from '@/components/Staff/Widgets';

interface Props {
    employee: {
        name: string;
        code: string;
        department: string;
        designation: string;
        type: string;
        joined_on: string;
        is_team_leader: boolean;
        manager: string | null;
        secondary_managers: string[];
        team: { name: string }[];
    };
    links: { cms: boolean; meals: boolean };
    today?: {
        started: string;
        late_minutes: number;
        source: string;
        break?: { minutes: number; on_break: boolean; allowed: number };
    } | null;
    announcement?: { title: string } | null;
    tasks?: { id: number | string; title: string; due_on: string | null }[];
    layout?: Layout;
}

function EndWork({ today }: { today: NonNullable<Props['today']> }) {
    const form = useForm({ password: '' });

    return (
        <form
            onSubmit={(e) => {
                e.preventDefault();
                form.post('/staff/attendance/end');
            }}
            className="neo-panel mt-8 space-y-3 rounded-2xl p-6 text-sm"
        >
            <p>
                Your working day started at <strong>{today.started}</strong>
                {today.late_minutes > 0 &&
                    ` (${today.late_minutes} min after opening time)`}
                .
            </p>
            {today.break && (
                <p className="flex flex-wrap items-center gap-3">
                    <button
                        type="button"
                        onClick={() =>
                            router.post(
                                '/staff/attendance/break',
                                {},
                                { preserveScroll: true },
                            )
                        }
                        className="rounded-xl border border-theme px-4 py-2 text-xs font-bold"
                    >
                        {today.break.on_break ? 'End break' : 'Start break'}
                    </button>
                    <span
                        className={
                            today.break.minutes > today.break.allowed
                                ? 'text-amber-500'
                                : 'text-theme-muted'
                        }
                    >
                        Break so far: {today.break.minutes} of{' '}
                        {today.break.allowed} min
                    </span>
                </p>
            )}
            <label htmlFor="end_password" className="block text-xs font-bold">
                Enter your password to end work and sign out
            </label>
            <input
                id="end_password"
                type="password"
                autoComplete="current-password"
                value={form.data.password}
                onChange={(e) => form.setData('password', e.target.value)}
                className="w-full max-w-xs rounded-xl border border-theme bg-theme-surface px-4 py-2"
            />
            {form.errors.password && (
                <p className="text-xs text-red-500">{form.errors.password}</p>
            )}
            <button
                type="submit"
                disabled={form.processing || !form.data.password}
                className="block rounded-xl bg-foreground px-5 py-2 text-xs font-black tracking-widest text-background uppercase disabled:opacity-50"
            >
                End work
            </button>
        </form>
    );
}

export default function StaffHome({
    employee,
    links,
    today,
    announcement,
    tasks = [],
    layout = { order: [], hidden: [] },
}: Props) {
    return (
        <>
            <Head title="Staff home" />
            {announcement && (
                <p className="mb-4 rounded-xl border border-theme p-3 text-sm">
                    New announcement:{' '}
                    <Link
                        href="/staff/announcements"
                        className="font-bold text-cyan-700 dark:text-cyan-400"
                    >
                        {announcement.title}
                    </Link>
                </p>
            )}
            <h1 className="text-3xl font-black">Hello, {employee.name}</h1>
            <p className="mt-1 text-sm text-theme-muted">
                {employee.designation} · {employee.department}
                {employee.is_team_leader && ' · Team Leader'}
            </p>

            <Widgets
                layout={layout}
                widgets={[
                    ...(today
                        ? [
                              {
                                  key: 'today',
                                  title: 'Working day',
                                  body: <EndWork today={today} />,
                              },
                          ]
                        : []),
                    {
                        key: 'tasks',
                        title: 'My tasks',
                        body: (
                            <section className="mt-8">
                                <h2 className="mb-2 text-lg font-bold">
                                    My tasks
                                </h2>
                                <ul className="space-y-1 text-sm">
                                    {tasks.map((task) => (
                                        <li key={task.id}>
                                            {task.title}
                                            {task.due_on &&
                                                ` · due ${task.due_on}`}
                                        </li>
                                    ))}
                                    {tasks.length === 0 && (
                                        <li>Nothing assigned to you.</li>
                                    )}
                                </ul>
                                <Link
                                    href="/staff/tasks"
                                    className="text-sm font-bold text-cyan-700 dark:text-cyan-400"
                                >
                                    All tasks →
                                </Link>
                            </section>
                        ),
                    },
                    {
                        key: 'details',
                        title: 'My details',
                        body: (
                            <>
                                <dl className="neo-panel mt-8 grid gap-4 rounded-2xl p-6 text-sm sm:grid-cols-2">
                                    <div>
                                        <dt className="text-xs font-bold text-theme-muted">
                                            Employee ID
                                        </dt>
                                        <dd>{employee.code}</dd>
                                    </div>
                                    <div>
                                        <dt className="text-xs font-bold text-theme-muted">
                                            Employment
                                        </dt>
                                        <dd>{employee.type}</dd>
                                    </div>
                                    <div>
                                        <dt className="text-xs font-bold text-theme-muted">
                                            Joined
                                        </dt>
                                        <dd>{employee.joined_on}</dd>
                                    </div>
                                    <div>
                                        <dt className="text-xs font-bold text-theme-muted">
                                            Reports to
                                        </dt>
                                        <dd>
                                            {employee.manager ??
                                                'Nobody set yet'}
                                            {employee.secondary_managers
                                                .length > 0 &&
                                                ` (also ${employee.secondary_managers.join(', ')})`}
                                        </dd>
                                    </div>
                                </dl>
                                <p className="mt-4 text-sm">
                                    <Link
                                        href="/staff/org-chart"
                                        className="font-bold text-cyan-700 dark:text-cyan-400"
                                    >
                                        Organisation chart →
                                    </Link>
                                    <Link
                                        href="/staff/activity"
                                        className="ml-4 font-bold text-cyan-700 dark:text-cyan-400"
                                    >
                                        My activity →
                                    </Link>
                                </p>
                            </>
                        ),
                    },
                    ...(employee.team.length > 0
                        ? [
                              {
                                  key: 'team',
                                  title: 'Your team',
                                  body: (
                                      <section className="mt-8">
                                          <h2 className="mb-2 text-lg font-bold">
                                              Your team
                                          </h2>
                                          <ul className="space-y-1 text-sm">
                                              {employee.team.map((member) => (
                                                  <li key={member.name}>
                                                      {member.name}
                                                  </li>
                                              ))}
                                          </ul>
                                      </section>
                                  ),
                              },
                          ]
                        : []),
                    ...(links.cms || links.meals
                        ? [
                              {
                                  key: 'tools',
                                  title: 'Your tools',
                                  body: (
                                      <section className="mt-8">
                                          <h2 className="mb-2 text-lg font-bold">
                                              Your tools
                                          </h2>
                                          <ul className="space-y-1 text-sm font-bold text-cyan-700 dark:text-cyan-400">
                                              {links.cms && (
                                                  <li>
                                                      <a href="/admin">
                                                          Open the admin panel
                                                      </a>
                                                  </li>
                                              )}
                                              {links.meals && (
                                                  <li>
                                                      <a href="/admin/meal-management">
                                                          Office lunch
                                                      </a>
                                                  </li>
                                              )}
                                          </ul>
                                      </section>
                                  ),
                              },
                          ]
                        : []),
                ]}
            />
        </>
    );
}

StaffHome.layout = (page: ReactNode) => <StaffLayout>{page}</StaffLayout>;
