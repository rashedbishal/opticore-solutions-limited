import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link, usePage } from '@inertiajs/react';
import { AnimatePresence, domMax, LazyMotion, motion } from 'framer-motion';
import {
    CalendarDays,
    ChevronRight,
    FileText,
    FolderKanban,
    Globe,
    Home,
    Inbox,
    LayoutDashboard,
    LogOut,
    Menu,
    MessageSquare,
    PlusCircle,
    Receipt,
    Settings,
    Sparkles,
    X,
} from 'lucide-react';
import { useRef, useState } from 'react';
import '../../../css/portal-layout.css';
import '../../../css/client-shell.css';
import useGlassSidebar from '@/cms-glass/useGlassSidebar';
import useSelectionPill from '@/cms-glass/useSelectionPill';
import ThemeSwitcher from '@/components/UI/ThemeSwitcher';

type Page = {
    label: string;
    href: string;
    icon: LucideIcon;
    /** an agency setting can switch the page off for this company */
    feature?: string;
    /** opens something on this page instead of going to a page */
    action?: () => void;
};

const openSupport = () =>
    window.dispatchEvent(new CustomEvent('open-support-chat'));

const GROUPS: { label: string; pages: Page[] }[] = [
    {
        label: 'My workspace',
        pages: [
            { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
            {
                label: 'Messages',
                href: '#messages',
                icon: MessageSquare,
                action: openSupport,
            },
            { label: 'Settings', href: '/profile', icon: Settings },
        ],
    },
    {
        label: 'Orders',
        pages: [
            {
                label: 'Start an order',
                href: '/order-drafts',
                icon: PlusCircle,
                feature: 'ordering',
            },
            { label: 'My requests', href: '/order-requests', icon: Inbox },
            { label: 'My quotations', href: '/quotations', icon: FileText },
            { label: 'My invoices', href: '/invoices', icon: Receipt },
        ],
    },
    {
        label: 'Work',
        pages: [
            { label: 'My projects', href: '/projects', icon: FolderKanban },
            {
                label: 'My meetings',
                href: '/meetings',
                icon: CalendarDays,
                feature: 'meetings',
            },
        ],
    },
];
// the website, one click away (it is not part of the portal, so its pages are never marked as the current one)
const WEBSITE: Page[] = [
    { label: 'Home', href: '/', icon: Home },
    { label: 'Who we are', href: '/about-us', icon: Globe },
    { label: 'Our services', href: '/services', icon: Sparkles },
];

const isCurrent = (path: string, href: string) =>
    path === href || path.startsWith(`${href}/`);

/**
 * The client portal's shell: a side panel of frosted glass with the brand's accent (deep navy in the dark theme) and
 * every portal page, the website one click away, and a header with where you are and the light/dark switch. It moves
 * like the CMS and staff panels (`useGlassSidebar`). The page itself keeps its own glass (`ClientGlass`).
 */
export default function ClientShell({ children }: { children: ReactNode }) {
    const { url, props } = usePage();
    const name =
        (props.auth as { user?: { name?: string } } | undefined)?.user?.name ??
        '';
    // features switched off for this company are left out of the panel
    const off = ((props as { disabledFeatures?: string[] }).disabledFeatures ??
        []) as string[];
    const groups = GROUPS.map((g) => ({
        ...g,
        pages: g.pages.filter((p) => !p.feature || !off.includes(p.feature)),
    }));
    const path = url.split('?')[0];
    const current = groups
        .flatMap((g) => g.pages)
        .find((p) => !p.action && isCurrent(path, p.href));
    const [leaving, setLeaving] = useState(false);

    const { sidebarVisible, sidebarRef, menuBtnRef, mainRef, toggleSidebar } =
        useGlassSidebar('client-sidebar');
    const navRef = useRef<HTMLElement>(null);
    const pillRef = useRef<HTMLSpanElement>(null);
    useSelectionPill(navRef, pillRef, path);

    const item = (page: Page, plain = false) => {
        const here = page === current;
        const inner = (
            <>
                <page.icon className="cms-nav-icon" aria-hidden="true" />
                <span className="cms-nav-text">{page.label}</span>
            </>
        );

        if (page.action) {
            return (
                <button
                    key={page.label}
                    type="button"
                    data-plain
                    onClick={() => {
                        // over the page (phone, tablet) the panel folds away first, so the chat opens in view
                        if (sidebarVisible && window.innerWidth < 1024) {
                            toggleSidebar();
                        }

                        page.action?.();
                    }}
                    className="cms-nav-link w-full"
                >
                    {inner}
                </button>
            );
        }

        // the home page is a separate app, so a plain link
        if (page.href === '/') {
            return (
                <a
                    key={page.href}
                    href={page.href}
                    data-plain
                    className="cms-nav-link"
                >
                    {inner}
                </a>
            );
        }

        if (plain) {
            return (
                <Link
                    key={page.href}
                    href={page.href}
                    data-plain
                    className="cms-nav-link"
                >
                    {inner}
                </Link>
            );
        }

        return (
            <Link
                key={page.href}
                href={page.href}
                data-plain
                aria-current={here ? 'page' : undefined}
                className={`cms-nav-link ${here ? 'is-active' : ''}`}
            >
                {inner}
            </Link>
        );
    };

    return (
        <LazyMotion features={domMax}>
            <div className="client-shell site-typography min-h-screen">
                {/* phones and tablets: the panel lies over the page, which is dimmed behind it */}
                <AnimatePresence>
                    {sidebarVisible && (
                        <motion.div
                            key="overlay"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            className="client-scrim fixed inset-0 z-40 lg:hidden"
                            onClick={toggleSidebar}
                        />
                    )}
                </AnimatePresence>

                <div
                    ref={sidebarRef}
                    id="client-menu"
                    data-gl-skip
                    className={`cms-sidebar client-side fixed inset-y-0 left-0 z-50 flex w-72 max-w-[86vw] transform flex-col lg:w-64 ${
                        sidebarVisible ? 'translate-x-0' : '-translate-x-full'
                    }`}
                    // closed, it is off the screen: out of the keyboard's way and hidden from screen readers
                    inert={!sidebarVisible}
                >
                    <div className="cms-side-brand relative flex h-16 shrink-0 items-center justify-between px-5">
                        <Link
                            href="/dashboard"
                            data-plain
                            aria-label="Opticore Solutions: my workspace"
                            className="flex items-center"
                        >
                            <img
                                src="/images/logo/opticore-logo.webp"
                                alt=""
                                width={623}
                                height={168}
                                decoding="async"
                                className="h-9 w-auto dark:hidden"
                            />
                            <img
                                src="/images/logo/opticore-logo-dark.webp"
                                alt=""
                                width={623}
                                height={168}
                                decoding="async"
                                className="hidden h-9 w-auto dark:block"
                            />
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
                            aria-label="My workspace"
                            className="relative space-y-1"
                        >
                            <span
                                ref={pillRef}
                                className="cms-nav-pill"
                                aria-hidden="true"
                            />
                            {groups.map((group, i) =>
                                group.pages.length === 0 ? null : (
                                    <div
                                        key={group.label}
                                        className={i === 0 ? '' : 'pt-3'}
                                    >
                                        <p className="cms-side-label mb-1 px-3">
                                            {group.label}
                                        </p>
                                        <div className="space-y-0.5">
                                            {group.pages.map((page) =>
                                                item(page),
                                            )}
                                        </div>
                                    </div>
                                ),
                            )}
                        </nav>
                        <nav
                            aria-label="Our website"
                            className="mt-4 space-y-0.5 pt-3"
                        >
                            <p className="cms-side-label mb-1 px-3">
                                Our website
                            </p>
                            {WEBSITE.map((page) => item(page, true))}
                        </nav>
                    </div>

                    <div className="cms-side-foot relative shrink-0 p-4">
                        <div className="cms-side-user mb-3 flex items-center gap-3">
                            <span
                                aria-hidden="true"
                                className="client-initial flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold"
                            >
                                {name.charAt(0).toUpperCase() || 'C'}
                            </span>
                            <span className="min-w-0 flex-1">
                                <span className="cms-side-user-name block truncate">
                                    {name}
                                </span>
                                <span className="cms-side-user-role block">
                                    Client
                                </span>
                            </span>
                        </div>
                        <Link
                            href="/logout"
                            method="post"
                            as="button"
                            data-plain
                            disabled={leaving}
                            onStart={() => setLeaving(true)}
                            onFinish={() => setLeaving(false)}
                            onClick={() =>
                                window.dispatchEvent(
                                    new CustomEvent('logout:start'),
                                )
                            }
                            className="cms-side-signout flex w-full items-center justify-center gap-2 disabled:opacity-50"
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
                    <header className="client-header sticky top-0 z-30 flex h-14 shrink-0 items-center gap-4 px-4 sm:px-6 lg:px-8">
                        <button
                            ref={menuBtnRef}
                            type="button"
                            aria-controls="client-menu"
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
                                href="/dashboard"
                                className="client-crumb hidden shrink-0 sm:block"
                            >
                                My workspace
                            </Link>
                            {current && current.href !== '/dashboard' && (
                                <>
                                    <ChevronRight
                                        aria-hidden="true"
                                        className="client-crumb-sep hidden h-3.5 w-3.5 shrink-0 sm:block"
                                        strokeWidth={2}
                                    />
                                    <span className="client-crumb client-crumb-here truncate">
                                        {current.label}
                                    </span>
                                </>
                            )}
                        </div>
                        <div className="flex flex-1 items-center justify-end gap-2">
                            <ThemeSwitcher className="h-9 w-9" />
                        </div>
                    </header>

                    {/* the page's glass fills the room beside the panel; the column sits inside it (ClientGlass) */}
                    <main className="relative flex flex-1 flex-col">
                        {children}
                    </main>
                </div>
            </div>
        </LazyMotion>
    );
}
