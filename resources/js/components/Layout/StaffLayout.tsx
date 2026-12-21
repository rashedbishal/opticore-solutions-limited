import type { ReactNode } from 'react';
import { Link, usePage } from '@inertiajs/react';
import { LogOut } from 'lucide-react';
import CmsBackground from '@/cms-glass/CmsBackground';
import useCmsLight from '@/cms-glass/useCmsLight';
import CallCenter from '@/components/Calls/CallCenter';
import ResponsiveTables from '@/components/Layout/ResponsiveTables';
import IdleLock from '@/components/Security/IdleLock';

const TABS = [
    { label: 'Home', href: '/staff' },
    { label: 'Attendance', href: '/staff/attendance' },
    { label: 'Leave', href: '/staff/leave' },
    { label: 'Evaluations', href: '/staff/evaluations' },
    { label: 'News', href: '/staff/announcements' },
    { label: 'Tasks', href: '/staff/tasks' },
    { label: 'Rooms', href: '/staff/rooms' },
    { label: 'Alerts', href: '/staff/alerts' },
    { label: 'Chat', href: '/staff/chat' },
    { label: 'Meetings', href: '/staff/meetings' },
    { label: 'Documents', href: '/staff/documents' },
    { label: 'Payslips', href: '/staff/payslips' },
    { label: 'Expenses', href: '/staff/expenses' },
    { label: 'My profile', href: '/staff/profile' },
];

/** Plain shell for the employee portal: name, two pages and sign out. */

export default function StaffLayout({ children }: { children: ReactNode }) {
    useCmsLight();
    const { url, props } = usePage();
    const unread = Number(props.staffUnread ?? 0);

    return (
        <div className="cms-glass min-h-screen">
            <CmsBackground />
            <IdleLock />
            <ResponsiveTables />
            <CallCenter />
            {typeof props.viewingAs === 'string' && (
                <p className="flex flex-wrap items-center justify-center gap-3 bg-amber-500 px-4 py-2 text-xs font-bold text-black">
                    You are viewing as {props.viewingAs}. Nothing can be
                    changed.
                    <Link
                        href="/staff/view-as/stop"
                        method="post"
                        as="button"
                        className="underline"
                    >
                        Stop viewing
                    </Link>
                </p>
            )}
            <header className="border-b border-theme">
                <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3">
                    <nav
                        aria-label="Staff portal"
                        className="flex flex-wrap gap-2"
                    >
                        {TABS.map((tab) => {
                            const path = url.split('?')[0];
                            const active =
                                tab.href === '/staff'
                                    ? path === tab.href
                                    : path === tab.href ||
                                      path.startsWith(`${tab.href}/`);

                            return (
                                <Link
                                    key={tab.href}
                                    href={tab.href}
                                    aria-current={active ? 'page' : undefined}
                                    className={`rounded-full px-4 py-2 text-xs font-bold ${
                                        active
                                            ? 'bg-foreground text-background'
                                            : 'text-theme-muted hover:text-foreground'
                                    }`}
                                >
                                    {tab.label}
                                    {tab.href === '/staff/alerts' &&
                                        unread > 0 && (
                                            <span className="ml-1 rounded-full bg-cyan-500 px-1.5 text-white">
                                                {unread}
                                            </span>
                                        )}
                                </Link>
                            );
                        })}
                    </nav>
                    <Link
                        href="/staff/logout"
                        method="post"
                        as="button"
                        className="flex items-center gap-2 text-xs font-bold text-theme-muted hover:text-foreground"
                    >
                        <LogOut className="h-4 w-4" /> Sign out
                    </Link>
                </div>
            </header>
            <main className="relative z-10 mx-auto max-w-3xl px-4 py-10">
                {children}
            </main>
        </div>
    );
}
