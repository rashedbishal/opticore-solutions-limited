import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Head, Link, router, useForm } from '@inertiajs/react';
import {
    CalendarClock,
    ClipboardList,
    Clock,
    Megaphone,
    MessageCircle,
    Receipt,
    TreePalm,
    Wallet,
} from 'lucide-react';
import { useState } from 'react';
import { QUIET, QUIET_SMALL } from '@/cms-glass/buttons';
import StaffLayout from '@/components/Layout/StaffLayout';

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
    policies_waiting?: number;
    tasks?: { id: number | string; title: string; due_on: string | null }[];
}

// the pages used every day, one press away
const SHORTCUTS: [string, string, LucideIcon][] = [
    ['Attendance', '/staff/attendance', Clock],
    ['Leave', '/staff/leave', TreePalm],
    ['Tasks', '/staff/tasks', ClipboardList],
    ['Chat', '/staff/chat', MessageCircle],
    ['Payslips', '/staff/payslips', Wallet],
    ['Expenses', '/staff/expenses', Receipt],
];

const greeting = (hour: number) =>
    hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

const initials = (name: string) =>
    name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((word) => word.charAt(0))
        .join('')
        .toUpperCase();

// how many of the team are named here; the rest are on the organisation chart
const TEAM_SHOWN = 4;

const shortDate = (day: string, year?: 'numeric') =>
    new Date(`${day}T00:00:00`).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year,
    });

function EndWork({ today }: { today: NonNullable<Props['today']> }) {
    const form = useForm({ password: '' });
    const rest = today.break;
    const over = !!rest && rest.minutes > rest.allowed;

    return (
        <form
            onSubmit={(e) => {
                e.preventDefault();
                form.post('/staff/attendance/end');
            }}
            className="neo-panel flex h-full flex-col gap-3 rounded-2xl p-5 text-sm"
        >
            <div>
                <h2 className="text-xs font-bold text-theme-muted">
                    Working day
                </h2>
                <p className="text-3xl font-light tabular-nums">
                    {today.started}
                </p>
                <p className="text-theme-muted">
                    started
                    {today.late_minutes > 0 &&
                        ` · ${today.late_minutes} min after opening time`}
                </p>
            </div>

            {rest && (
                <div>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <span
                            className={
                                over ? 'text-amber-600' : 'text-theme-muted'
                            }
                        >
                            Break so far: {rest.minutes} of {rest.allowed} min
                        </span>
                        <button
                            type="button"
                            onClick={() =>
                                router.post(
                                    '/staff/attendance/break',
                                    {},
                                    { preserveScroll: true },
                                )
                            }
                            className={QUIET_SMALL}
                        >
                            {rest.on_break ? 'End break' : 'Start break'}
                        </button>
                    </div>
                    <div
                        aria-hidden="true"
                        className="mt-2 h-1.5 overflow-hidden rounded-full bg-black/10"
                    >
                        <div
                            className={`h-full rounded-full ${over ? 'bg-amber-500' : 'bg-blue-600'}`}
                            style={{
                                width: `${Math.min(100, (rest.minutes / Math.max(1, rest.allowed)) * 100)}%`,
                            }}
                        />
                    </div>
                </div>
            )}

            <div className="mt-auto">
                <label
                    htmlFor="end_password"
                    className="mb-2 block text-xs font-bold"
                >
                    Enter your password to end work and sign out
                </label>
                <div className="flex flex-wrap items-center gap-2">
                    <input
                        id="end_password"
                        type="password"
                        autoComplete="current-password"
                        value={form.data.password}
                        onChange={(e) =>
                            form.setData('password', e.target.value)
                        }
                        className="min-w-0 flex-1 rounded-xl border border-theme bg-theme-surface px-4 py-2"
                    />
                    <button
                        type="submit"
                        disabled={form.processing || !form.data.password}
                        className={QUIET}
                    >
                        End work
                    </button>
                </div>
                {form.errors.password && (
                    <p className="mt-1 text-xs text-red-500">
                        {form.errors.password}
                    </p>
                )}
            </div>
        </form>
    );
}

export default function StaffHome({
    employee,
    links,
    today,
    announcement,
    policies_waiting = 0,
    tasks = [],
}: Props) {
    // (read once: the staff portal is drawn in the browser only, so this is the person's own clock)
    const [now] = useState(() => new Date());
    // the person's own day, as YYYY-MM-DD, to tell a late task from one still due
    const todayIs = now.toLocaleDateString('en-CA');

    return (
        <div className="space-y-4">
            <Head title="Staff home" />

            <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
                <div>
                    <p className="text-sm font-bold text-blue-700">
                        {greeting(now.getHours())} ·{' '}
                        {now.toLocaleDateString('en-GB', {
                            weekday: 'long',
                            day: 'numeric',
                            month: 'long',
                        })}
                    </p>
                    <h1 className="mt-1 text-2xl font-black sm:text-3xl">
                        Hello, {employee.name}
                    </h1>
                    <p className="mt-1 text-sm text-theme-muted">
                        {employee.designation} · {employee.department}
                        {employee.is_team_leader && ' · Team Leader'}
                    </p>
                </div>
                {announcement && (
                    <Link
                        href="/staff/announcements"
                        className={`${QUIET} max-w-full gap-2`}
                    >
                        <Megaphone
                            className="h-4 w-4 shrink-0"
                            aria-hidden="true"
                        />
                        <span className="truncate">
                            New: {announcement.title}
                        </span>
                    </Link>
                )}
            </header>

            {policies_waiting > 0 && (
                <Link
                    href="/staff/documents"
                    role="status"
                    className="neo-panel block rounded-2xl p-4 text-sm font-bold"
                >
                    {policies_waiting === 1
                        ? 'A policy is waiting for you to read and acknowledge.'
                        : `${policies_waiting} policies are waiting for you to read and acknowledge.`}{' '}
                    <span className="text-blue-700">Open documents →</span>
                </Link>
            )}

            <nav
                aria-label="Shortcuts"
                className="grid grid-cols-3 gap-3 sm:grid-cols-6"
            >
                {SHORTCUTS.map(([label, href, Icon]) => (
                    <Link
                        key={href}
                        href={href}
                        className="neo-panel flex flex-col items-center justify-center gap-2 rounded-2xl px-2 py-3 text-xs font-bold transition-transform hover:-translate-y-0.5 motion-reduce:transition-none xl:flex-row"
                    >
                        <Icon
                            className="h-5 w-5 shrink-0 text-blue-700"
                            aria-hidden="true"
                        />
                        {label}
                    </Link>
                ))}
            </nav>

            <div className="grid gap-4 lg:grid-cols-12">
                {today && (
                    <div className="lg:col-span-5">
                        <EndWork today={today} />
                    </div>
                )}
                <section
                    className={`neo-panel flex flex-col rounded-2xl p-5 ${today ? 'lg:col-span-7' : 'lg:col-span-12'}`}
                >
                    <div className="flex items-center justify-between gap-3">
                        <h2 className="text-lg font-bold">My tasks</h2>
                        <Link href="/staff/tasks" className={QUIET_SMALL}>
                            All tasks →
                        </Link>
                    </div>
                    {tasks.length === 0 ? (
                        <p className="m-auto flex items-center gap-2 py-8 text-sm text-theme-muted">
                            <CalendarClock
                                className="h-5 w-5"
                                aria-hidden="true"
                            />
                            Nothing assigned to you.
                        </p>
                    ) : (
                        <ul className="mt-2 divide-y divide-black/5 text-sm">
                            {tasks.map((task) => (
                                <li
                                    key={task.id}
                                    className="flex items-center justify-between gap-4 py-2"
                                >
                                    <span className="min-w-0 truncate">
                                        {task.title}
                                    </span>
                                    {task.due_on && (
                                        <span
                                            className={`shrink-0 text-xs tabular-nums ${task.due_on < todayIs ? 'font-bold text-red-600' : 'text-theme-muted'}`}
                                        >
                                            {task.due_on < todayIs
                                                ? 'Overdue · '
                                                : 'Due '}
                                            {shortDate(task.due_on)}
                                        </span>
                                    )}
                                </li>
                            ))}
                        </ul>
                    )}
                </section>
            </div>

            <div className="grid gap-4 lg:grid-cols-12">
                <section
                    className={`neo-panel rounded-2xl p-5 ${employee.team.length > 0 || links.cms || links.meals ? 'lg:col-span-7' : 'lg:col-span-12'}`}
                >
                    <dl className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
                        {[
                            ['Employee ID', employee.code],
                            ['Employment', employee.type],
                            [
                                'Joined',
                                shortDate(employee.joined_on, 'numeric'),
                            ],
                        ].map(([term, value]) => (
                            <div key={term}>
                                <dt className="text-xs font-bold text-theme-muted">
                                    {term}
                                </dt>
                                <dd>{value}</dd>
                            </div>
                        ))}
                        <div>
                            <dt className="text-xs font-bold text-theme-muted">
                                Reports to
                            </dt>
                            <dd>
                                <span>
                                    {employee.manager ?? 'Nobody set yet'}
                                </span>
                                {employee.secondary_managers.length > 0 &&
                                    ` (also ${employee.secondary_managers.join(', ')})`}
                            </dd>
                        </div>
                    </dl>
                    <p className="mt-3 flex flex-wrap gap-2">
                        <Link href="/staff/org-chart" className={QUIET_SMALL}>
                            Organisation chart →
                        </Link>
                        <Link href="/staff/activity" className={QUIET_SMALL}>
                            My activity →
                        </Link>
                    </p>
                </section>

                {(employee.team.length > 0 || links.cms || links.meals) && (
                    <section className="neo-panel rounded-2xl p-5 lg:col-span-5">
                        {employee.team.length > 0 && (
                            <>
                                <h2 className="mb-3 text-lg font-bold">
                                    Your team
                                </h2>
                                <ul className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
                                    {employee.team
                                        .slice(0, TEAM_SHOWN)
                                        .map((member) => (
                                            <li
                                                key={member.name}
                                                className="flex items-center gap-2"
                                            >
                                                <span
                                                    aria-hidden="true"
                                                    className="grid h-7 w-7 place-items-center rounded-full bg-blue-100 text-xs font-bold text-blue-800"
                                                >
                                                    {initials(member.name)}
                                                </span>
                                                <span>{member.name}</span>
                                            </li>
                                        ))}
                                    {employee.team.length > TEAM_SHOWN && (
                                        <li className="flex items-center">
                                            <Link
                                                href="/staff/org-chart"
                                                className="font-bold text-blue-700 underline underline-offset-2"
                                            >
                                                +
                                                {employee.team.length -
                                                    TEAM_SHOWN}{' '}
                                                more
                                            </Link>
                                        </li>
                                    )}
                                </ul>
                            </>
                        )}
                        {(links.cms || links.meals) && (
                            <>
                                <h2
                                    className={`mb-3 text-lg font-bold ${employee.team.length > 0 ? 'mt-4' : ''}`}
                                >
                                    Your tools
                                </h2>
                                <p className="flex flex-wrap gap-2">
                                    {links.cms && (
                                        <a
                                            href="/admin"
                                            className={QUIET_SMALL}
                                        >
                                            Open the admin panel
                                        </a>
                                    )}
                                    {links.meals && (
                                        <a
                                            href="/admin/meal-management"
                                            className={QUIET_SMALL}
                                        >
                                            Office lunch
                                        </a>
                                    )}
                                </p>
                            </>
                        )}
                    </section>
                )}
            </div>
        </div>
    );
}

StaffHome.layout = (page: ReactNode) => <StaffLayout>{page}</StaffLayout>;
