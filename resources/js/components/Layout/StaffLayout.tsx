import type { ReactNode } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import { domMax, LazyMotion } from 'framer-motion';
import { Lock, LogOut, Menu, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import CmsBackground from '@/cms-glass/CmsBackground';
import useCmsLight from '@/cms-glass/useCmsLight';
import CmsLoadingOverlay from '@/components/Admin/CmsLoadingOverlay';
import PasswordConfirmModal from '@/components/Admin/PasswordConfirmModal';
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

/** A message from the server (saved, refused, a one-time token): stays until it is closed. */
function FlashNotice({
    kind,
    text,
}: {
    kind: 'success' | 'error';
    text: string;
}) {
    const [open, setOpen] = useState(true);

    if (!open) {
        return null;
    }

    return (
        <div
            role={kind === 'error' ? 'alert' : 'status'}
            className="fixed top-4 right-4 z-[60] flex max-w-md items-start gap-3 rounded-2xl border border-theme bg-white/90 px-4 py-3 text-sm text-theme shadow-lg backdrop-blur"
        >
            <span
                className={
                    kind === 'error'
                        ? 'font-semibold text-red-600'
                        : 'font-semibold text-emerald-700'
                }
            >
                {kind === 'error' ? 'Error' : 'Done'}
            </span>
            <span className="min-w-0 flex-1 break-words select-text">
                {text}
            </span>
            <button
                type="button"
                aria-label="Close message"
                onClick={() => setOpen(false)}
                className="text-theme-muted"
            >
                ×
            </button>
        </div>
    );
}

/** Plain shell for the employee portal: its pages and sign out. */
export default function StaffLayout({ children }: { children: ReactNode }) {
    useCmsLight();
    const { url, props } = usePage();
    const unread = Number(props.staffUnread ?? 0);
    // (the Lock button needs a PIN: the idle lock time is set together with it)
    const lockMinutes = Number(props.screenLockMinutes ?? 0);
    const flash = (props.flash ?? {}) as { success?: string; error?: string };
    const notice = flash.error ?? flash.success ?? null;
    // a new visit shows its own message even when the words are the same as last time
    const [visit, setVisit] = useState(0);
    const [menuOpen, setMenuOpen] = useState(false);
    const path = url.split('?')[0];
    const current = TABS.find(
        ({ href }) =>
            path === href || (href !== '/staff' && path.startsWith(`${href}/`)),
    );

    useEffect(() => router.on('success', () => setVisit((v) => v + 1)), []);

    return (
        // (the lock card and other motion elements need LazyMotion, as in the admin layout, or they stay invisible)
        <LazyMotion features={domMax}>
            <div className="cms-glass min-h-screen">
                <CmsBackground />
                <CmsLoadingOverlay />
                <PasswordConfirmModal />
                <IdleLock />
                <ResponsiveTables />
                <CallCenter />
                {notice && (
                    <FlashNotice
                        key={`${visit}:${notice}`}
                        kind={flash.error ? 'error' : 'success'}
                        text={notice}
                    />
                )}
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
                    <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3 md:flex-nowrap md:gap-4">
                        {/* phones: one button that names the page and opens the list, instead of six rows of links */}
                        <button
                            type="button"
                            aria-expanded={menuOpen}
                            aria-controls="staff-menu"
                            onClick={() => setMenuOpen(!menuOpen)}
                            className="flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold md:hidden"
                        >
                            {menuOpen ? (
                                <X className="h-4 w-4" />
                            ) : (
                                <Menu className="h-4 w-4" />
                            )}
                            {current?.label ?? 'Menu'}
                            {unread > 0 && !menuOpen && (
                                <span className="rounded-full bg-cyan-500 px-1.5 text-xs text-white">
                                    {unread}
                                    <span className="sr-only"> new alerts</span>
                                </span>
                            )}
                        </button>
                        <nav
                            id="staff-menu"
                            aria-label="Staff portal"
                            className={`order-last w-full grid-cols-2 gap-2 md:order-none md:flex md:w-auto md:flex-wrap ${menuOpen ? 'grid' : 'hidden'}`}
                        >
                            {TABS.map((tab) => (
                                <Link
                                    key={tab.href}
                                    href={tab.href}
                                    aria-current={
                                        tab === current ? 'page' : undefined
                                    }
                                    onClick={() => setMenuOpen(false)}
                                    className={`rounded-full px-4 py-2 text-xs font-bold ${
                                        tab === current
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
                            ))}
                        </nav>
                        <div className="flex shrink-0 items-center gap-2">
                            {lockMinutes > 0 && (
                                <button
                                    type="button"
                                    onClick={() =>
                                        window.dispatchEvent(
                                            new Event('opticore:lock-screen'),
                                        )
                                    }
                                    className="flex items-center gap-2 px-3 py-2 text-xs font-bold whitespace-nowrap text-theme-muted hover:text-foreground"
                                >
                                    <Lock className="h-4 w-4" /> Lock
                                </button>
                            )}
                            <Link
                                href="/staff/logout"
                                method="post"
                                as="button"
                                className="flex items-center gap-2 px-3 py-2 text-xs font-bold whitespace-nowrap text-theme-muted hover:text-foreground"
                            >
                                <LogOut className="h-4 w-4" /> Sign out
                            </Link>
                        </div>
                    </div>
                </header>
                <main className="relative z-10 mx-auto max-w-3xl px-4 py-6 md:py-10">
                    {children}
                </main>
            </div>
        </LazyMotion>
    );
}
