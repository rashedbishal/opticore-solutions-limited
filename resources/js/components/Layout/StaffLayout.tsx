import type { ReactNode } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import { domMax, LazyMotion } from 'framer-motion';
import { Lock, LogOut, Menu, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import CmsBackground from '@/cms-glass/CmsBackground';
import useCmsLight from '@/cms-glass/useCmsLight';
import AskDialog from '@/components/Admin/AskDialog';
import CmsLoadingOverlay from '@/components/Admin/CmsLoadingOverlay';
import { Notice, Notices } from '@/components/Admin/Notices';
import PasswordConfirmModal from '@/components/Admin/PasswordConfirmModal';
import CallCenter from '@/components/Calls/CallCenter';
import ResponsiveTables from '@/components/Layout/ResponsiveTables';
import IdleLock from '@/components/Security/IdleLock';
import useEscapeKey from '@/hooks/useEscapeKey';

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

    return (
        <Notices>
            {open && (
                <Notice
                    error={kind === 'error'}
                    title={kind === 'error' ? 'That did not work' : 'Done'}
                    onClose={() => setOpen(false)}
                >
                    {text}
                </Notice>
            )}
        </Notices>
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
    const header = useRef<HTMLElement>(null);
    const menuButton = useRef<HTMLButtonElement>(null);
    const path = url.split('?')[0];
    const current = TABS.find(
        ({ href }) =>
            path === href || (href !== '/staff' && path.startsWith(`${href}/`)),
    );

    useEffect(() => router.on('success', () => setVisit((v) => v + 1)), []);

    // the phone's list of pages closes with Escape and by pressing outside it
    useEscapeKey(() => {
        setMenuOpen(false);
        menuButton.current?.focus({ preventScroll: true });
    }, menuOpen);

    useEffect(() => {
        if (!menuOpen) {
            return;
        }

        const onDown = (event: PointerEvent) => {
            if (!header.current?.contains(event.target as Node)) {
                setMenuOpen(false);
            }
        };

        document.addEventListener('pointerdown', onDown);

        return () => document.removeEventListener('pointerdown', onDown);
    }, [menuOpen]);

    return (
        // (the lock card and other motion elements need LazyMotion, as in the admin layout, or they stay invisible)
        <LazyMotion features={domMax}>
            <div className="cms-glass min-h-screen">
                <CmsBackground />
                <PasswordConfirmModal />
                <IdleLock />
                <AskDialog />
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
                <header ref={header} className="border-b border-theme">
                    <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3 md:flex-nowrap md:gap-4">
                        {/* phones: one button that names the page and opens the list, instead of six rows of links */}
                        <button
                            ref={menuButton}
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
                                    className="flex items-center gap-2 rounded-full px-3 py-2 text-xs font-bold whitespace-nowrap text-theme-muted hover:text-foreground"
                                >
                                    <Lock className="h-4 w-4" /> Lock
                                </button>
                            )}
                            <Link
                                href="/staff/logout"
                                method="post"
                                as="button"
                                className="flex items-center gap-2 rounded-full px-3 py-2 text-xs font-bold whitespace-nowrap text-theme-muted hover:text-foreground"
                            >
                                <LogOut className="h-4 w-4" /> Sign out
                            </Link>
                        </div>
                    </div>
                </header>
                <div className="relative min-h-[70vh]">
                    <CmsLoadingOverlay page />
                    <main className="relative z-10 mx-auto max-w-3xl px-4 py-6 md:py-10">
                        {children}
                    </main>
                </div>
            </div>
        </LazyMotion>
    );
}
