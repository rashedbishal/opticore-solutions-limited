import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import { AnimatePresence, domMax, LazyMotion, motion } from 'framer-motion';
import {
    Bell,
    ChevronRight,
    ClipboardCheck,
    Clock,
    DoorOpen,
    FileText,
    Home,
    Lock,
    LogOut,
    Megaphone,
    Menu,
    MessageCircle,
    Palmtree,
    Receipt,
    Star,
    UserRound,
    Video,
    Wallet,
    X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import '../../../css/portal-layout.css';
import '../../../css/staff-shell.css';
import CmsBackground from '@/cms-glass/CmsBackground';
import useCmsLight from '@/cms-glass/useCmsLight';
import useGlassSidebar from '@/cms-glass/useGlassSidebar';
import useSelectionPill from '@/cms-glass/useSelectionPill';
import AskDialog from '@/components/Admin/AskDialog';
import CmsLoadingOverlay from '@/components/Admin/CmsLoadingOverlay';
import { Notice, Notices } from '@/components/Admin/Notices';
import PasswordConfirmModal from '@/components/Admin/PasswordConfirmModal';
import CallCenter from '@/components/Calls/CallCenter';
import ResponsiveTables from '@/components/Layout/ResponsiveTables';
import IdleLock from '@/components/Security/IdleLock';

type Page = { label: string; href: string; icon: LucideIcon };

const GROUPS: { label: string; pages: Page[] }[] = [
    {
        label: 'My day',
        pages: [
            { label: 'Home', href: '/staff', icon: Home },
            { label: 'Attendance', href: '/staff/attendance', icon: Clock },
            { label: 'Leave', href: '/staff/leave', icon: Palmtree },
            { label: 'Tasks', href: '/staff/tasks', icon: ClipboardCheck },
        ],
    },
    {
        label: 'Together',
        pages: [
            { label: 'Chat', href: '/staff/chat', icon: MessageCircle },
            { label: 'Rooms', href: '/staff/rooms', icon: DoorOpen },
            { label: 'Meetings', href: '/staff/meetings', icon: Video },
            { label: 'News', href: '/staff/announcements', icon: Megaphone },
            { label: 'Alerts', href: '/staff/alerts', icon: Bell },
        ],
    },
    {
        label: 'My records',
        pages: [
            { label: 'Payslips', href: '/staff/payslips', icon: Wallet },
            { label: 'Expenses', href: '/staff/expenses', icon: Receipt },
            { label: 'Documents', href: '/staff/documents', icon: FileText },
            { label: 'Evaluations', href: '/staff/evaluations', icon: Star },
        ],
    },
];
const PROFILE: Page = {
    label: 'My profile',
    href: '/staff/profile',
    icon: UserRound,
};
const ALERTS = '/staff/alerts';
const PAGES = [...GROUPS.flatMap((g) => g.pages), PROFILE];
// pages reached from other pages, not from the panel: the header still names them
const ELSEWHERE = [
    { label: 'My activity', href: '/staff/activity' },
    { label: 'Org chart', href: '/staff/org-chart' },
    { label: 'Call check', href: '/staff/call-check' },
];

const isCurrent = (path: string, href: string) =>
    path === href || (href !== '/staff' && path.startsWith(`${href}/`));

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

/**
 * The employee portal's shell: a side panel of light frosted glass (the CMS's is navy) with the pages in three groups,
 * and a header with the menu button, where you are and the alerts. The panel moves exactly like the CMS one
 * (`useGlassSidebar`). Pages sit in a column of about 1100 px.
 */
export default function StaffLayout({ children }: { children: ReactNode }) {
    useCmsLight();
    const { url, props } = usePage();
    const unread = Number(props.staffUnread ?? 0);
    // (the Lock button needs a PIN: the idle lock time is set together with it)
    const lockMinutes = Number(props.screenLockMinutes ?? 0);
    const flash = (props.flash ?? {}) as { success?: string; error?: string };
    const notice = flash.error ?? flash.success ?? null;
    const name =
        (props.auth as { user?: { name?: string } } | undefined)?.user?.name ??
        '';
    // a new visit shows its own message even when the words are the same as last time
    const [visit, setVisit] = useState(0);
    const path = url.split('?')[0];
    const current = PAGES.find(({ href }) => isCurrent(path, href));
    const where =
        current ?? ELSEWHERE.find(({ href }) => isCurrent(path, href));

    const { sidebarVisible, sidebarRef, menuBtnRef, mainRef, toggleSidebar } =
        useGlassSidebar('staff-sidebar');
    const navRef = useRef<HTMLElement>(null);
    const pillRef = useRef<HTMLSpanElement>(null);
    useSelectionPill(navRef, pillRef, path);

    useEffect(() => router.on('success', () => setVisit((v) => v + 1)), []);

    const link = (page: Page, badge = 0) => {
        const here = page === current;

        return (
            <Link
                key={page.href}
                href={page.href}
                data-plain
                aria-current={here ? 'page' : undefined}
                className={`cms-nav-link ${here ? 'is-active' : ''}`}
            >
                <page.icon className="cms-nav-icon" aria-hidden="true" />
                <span className="cms-nav-text">{page.label}</span>
                {badge > 0 && (
                    <span className="staff-count ml-auto">
                        {badge}
                        <span className="sr-only"> new</span>
                    </span>
                )}
            </Link>
        );
    };

    return (
        // (the lock card and other motion elements need LazyMotion, as in the admin layout, or they stay invisible)
        <LazyMotion features={domMax}>
            <div className="cms-glass staff-shell min-h-screen">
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

                {/* phones and tablets: the panel lies over the page, which is dimmed behind it */}
                <AnimatePresence>
                    {sidebarVisible && (
                        <motion.div
                            key="overlay"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            className="staff-scrim fixed inset-0 z-40 lg:hidden"
                            onClick={toggleSidebar}
                        />
                    )}
                </AnimatePresence>

                <div
                    ref={sidebarRef}
                    id="staff-menu"
                    data-gl-skip
                    className={`cms-sidebar staff-side fixed inset-y-0 left-0 z-50 flex w-72 max-w-[86vw] transform flex-col lg:w-64 ${
                        sidebarVisible ? 'translate-x-0' : '-translate-x-full'
                    }`}
                    // closed, it is off the screen: out of the keyboard's way and hidden from screen readers
                    inert={!sidebarVisible}
                >
                    <div className="cms-side-brand relative flex h-16 shrink-0 items-center justify-between px-5">
                        <Link
                            href="/staff"
                            data-plain
                            className="flex items-center gap-3"
                        >
                            <span className="cms-side-logo relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg">
                                <img
                                    src="/images/logo/opticore-icon.webp"
                                    alt=""
                                    decoding="async"
                                    width={20}
                                    height={20}
                                    className="relative h-6 w-6 object-contain"
                                />
                            </span>
                            <span>
                                <span className="cms-side-name block">
                                    Opticore Solutions
                                </span>
                                <span className="cms-side-sub block">
                                    Staff portal
                                </span>
                            </span>
                        </Link>
                        <button
                            type="button"
                            aria-label="Close menu"
                            data-plain
                            onClick={toggleSidebar}
                            className="cms-side-close lg:hidden"
                        >
                            <X className="h-5 w-5" />
                        </button>
                    </div>

                    <div className="cms-side-scroll relative flex-1 overflow-y-auto px-3 py-4">
                        <nav
                            ref={navRef}
                            aria-label="Staff portal"
                            className="relative space-y-1"
                        >
                            <span
                                ref={pillRef}
                                className="cms-nav-pill"
                                aria-hidden="true"
                            />
                            {GROUPS.map((group, i) => (
                                <div
                                    key={group.label}
                                    className={i === 0 ? '' : 'pt-3'}
                                >
                                    <p className="cms-side-label mb-1 px-3">
                                        {group.label}
                                    </p>
                                    <div className="space-y-0.5">
                                        {group.pages.map((page) =>
                                            link(
                                                page,
                                                page.href === ALERTS
                                                    ? unread
                                                    : 0,
                                            ),
                                        )}
                                    </div>
                                </div>
                            ))}
                        </nav>
                    </div>

                    <div className="cms-side-foot relative shrink-0 space-y-1 p-4">
                        <div className="cms-side-user mb-2 flex items-center gap-3">
                            <span
                                aria-hidden="true"
                                className="staff-initial flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold"
                            >
                                {name.charAt(0).toUpperCase() || 'S'}
                            </span>
                            <span className="min-w-0 flex-1">
                                <span className="cms-side-user-name block truncate">
                                    {name}
                                </span>
                                <span className="cms-side-user-role block">
                                    Staff
                                </span>
                            </span>
                        </div>
                        <nav aria-label="My account" className="space-y-0.5">
                            {link(PROFILE)}
                            {lockMinutes > 0 && (
                                <button
                                    type="button"
                                    data-plain
                                    onClick={() =>
                                        window.dispatchEvent(
                                            new Event('opticore:lock-screen'),
                                        )
                                    }
                                    className="cms-nav-link w-full"
                                >
                                    <Lock
                                        className="cms-nav-icon"
                                        aria-hidden="true"
                                    />
                                    <span className="cms-nav-text">
                                        Lock screen
                                    </span>
                                </button>
                            )}
                        </nav>
                        <Link
                            href="/staff/logout"
                            method="post"
                            as="button"
                            data-plain
                            className="cms-side-signout mt-2 flex w-full items-center justify-center gap-2"
                        >
                            <LogOut className="h-3.5 w-3.5" />
                            Sign out
                        </Link>
                    </div>
                </div>

                <div
                    ref={mainRef}
                    className={`relative z-10 flex min-h-screen flex-col transition-[padding] duration-[800ms] ease-[cubic-bezier(0.3,0.05,0.15,1)] motion-reduce:transition-none ${sidebarVisible ? 'lg:pl-64' : 'lg:pl-0'}`}
                >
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
                    <header className="staff-header sticky top-0 z-30 flex h-14 shrink-0 items-center gap-4 px-4 sm:px-6 lg:px-8">
                        <button
                            ref={menuBtnRef}
                            type="button"
                            aria-controls="staff-menu"
                            aria-expanded={sidebarVisible}
                            onClick={toggleSidebar}
                            className="-m-2 rounded-lg p-2"
                        >
                            <span className="sr-only">
                                {sidebarVisible ? 'Hide menu' : 'Show menu'}
                            </span>
                            <Menu className="h-5 w-5" />
                        </button>
                        <div className="flex min-w-0 items-center gap-2">
                            <Link
                                href="/staff"
                                className="staff-crumb hidden shrink-0 sm:block"
                            >
                                Staff
                            </Link>
                            {where && (
                                <>
                                    <ChevronRight
                                        aria-hidden="true"
                                        className="staff-crumb-sep hidden h-3.5 w-3.5 shrink-0 sm:block"
                                        strokeWidth={2}
                                    />
                                    <span className="staff-crumb staff-crumb-here truncate">
                                        {where.label}
                                    </span>
                                </>
                            )}
                        </div>
                        <div className="flex flex-1 items-center justify-end">
                            <Link
                                href={ALERTS}
                                className="relative rounded-full p-2"
                                aria-label={
                                    unread > 0
                                        ? `Alerts, ${unread} new`
                                        : 'Alerts'
                                }
                            >
                                <Bell className="h-5 w-5" aria-hidden="true" />
                                {unread > 0 && (
                                    <span
                                        aria-hidden="true"
                                        className="staff-count absolute -top-0.5 -right-0.5"
                                    >
                                        {unread}
                                    </span>
                                )}
                            </Link>
                        </div>
                    </header>
                    <div className="pointer-events-none sticky top-14 z-20 h-0">
                        <div className="cms-scroll-edge" aria-hidden="true" />
                    </div>

                    <main className="relative flex-1 py-6 md:py-8">
                        <CmsLoadingOverlay page />
                        <div className="portal-page relative z-10 mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
                            {children}
                        </div>
                    </main>
                </div>
            </div>
        </LazyMotion>
    );
}
