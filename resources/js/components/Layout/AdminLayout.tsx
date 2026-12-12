import type { PaymentReceivedPayload } from '@/components/Admin/PaymentNotificationListener';
import type { SharedPageProps } from '@/types';
import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    AnimatePresence,
    domMax,
    LazyMotion,
    m as motion,
} from 'framer-motion';
import {
    LayoutDashboard,
    LayoutGrid,
    Image,
    FileText,
    MessageSquare,
    Users,
    UserCheck,
    LogOut,
    Menu,
    X,
    Mail,
    Briefcase,
    FolderTree,
    Layers,
    Contact,
    Inbox,
    Receipt,
    Clock,
    BookOpen,
    Gauge,
    Workflow,
    Bot,
    Building2,
    Megaphone,
    Siren,
    Trophy,
    Wallet,
    FolderKanban,
    ListChecks,
    Star,
    CheckCircle2,
    AlertCircle,
    HelpCircle,
    FileUser,
    ShoppingCart,
    ArrowLeftRight,
    DollarSign,
    Settings,
    Send,
    UtensilsCrossed,
    Activity,
    HeartPulse,
    Waypoints,
    HardDrive,
    ScrollText,
} from 'lucide-react';
import React, { useState, useEffect, useCallback, useRef } from 'react';
import AdminNotificationBell from '@/components/Admin/AdminNotificationBell';
import CallAlertsButton from '@/components/Admin/Calling/CallAlertsButton';
import Softphone from '@/components/Admin/Calling/Softphone';
import CmsLoadingOverlay from '@/components/Admin/CmsLoadingOverlay';
import LeadNavGroup, {
    visibleLeadNavLinks,
} from '@/components/Admin/LeadNavGroup';
import NotificationListener from '@/components/Admin/NotificationListener';
import PaymentNotificationListener from '@/components/Admin/PaymentNotificationListener';
import IdleLock from '@/components/Security/IdleLock';
import useEchoReady from '@/hooks/useEchoReady';
import { canUseLeads } from '@/lib/leadAccess';
import adminRoutes from '@/routes/admin';

interface AdminLayoutProps {
    children: React.ReactNode;
    title?: string;
    fullWidth?: boolean;
    /** Hides the sidebar entirely (used by the three-card home). */
    hideSidebar?: boolean;
}

const CHAT_PAGE_PATH = '/admin/customer-conversations';

/**
 * Placeholder NAV_ITEMS key for the "Leads" fold-out group. Not a real
 * permission key: its visibility comes from the admin's lead role / mother
 * admin status (see LeadNavGroup), never from `permissions`/`full_access`.
 */
const LEADS_GROUP_KEY = '__leads-group';

const NAV_ITEMS = [
    {
        name: 'Dashboard',
        href: '/admin/dashboard',
        icon: LayoutDashboard,
        key: null,
    },
    {
        name: 'Customer Support',
        href: '/admin/customer-conversations',
        icon: MessageSquare,
        key: 'customer-conversations',
    },
    {
        name: 'Leads',
        href: '/admin/lead',
        icon: MessageSquare,
        key: LEADS_GROUP_KEY,
    },
    {
        name: 'Portfolios',
        href: '/admin/portfolios',
        icon: Image,
        key: 'portfolios',
    },
    {
        name: 'Categories',
        href: '/admin/categories',
        icon: FolderTree,
        key: 'categories',
    },
    {
        name: 'Services',
        href: '/admin/services',
        icon: ListChecks,
        key: 'services',
    },
    {
        name: 'Projects',
        href: '/admin/projects',
        icon: FolderKanban,
        key: 'projects',
    },
    {
        name: 'Attendance',
        href: '/admin/attendance',
        icon: Clock,
        key: 'attendance',
    },
    {
        name: 'Evaluations',
        href: '/admin/evaluations',
        icon: Trophy,
        key: 'evaluations',
    },
    {
        name: 'Payroll',
        href: '/admin/payroll',
        icon: Wallet,
        key: 'payroll',
    },
    {
        name: 'Announcements',
        href: '/admin/announcements',
        icon: Megaphone,
        key: 'announcements',
    },
    {
        name: 'Expenses',
        href: '/admin/expenses',
        icon: Receipt,
        key: 'expenses',
    },
    {
        name: 'Accounting',
        href: '/admin/accounting',
        icon: BookOpen,
        key: 'accounting',
    },
    {
        name: 'Agency overview',
        href: '/admin/agency-overview',
        icon: Gauge,
        key: 'agency-overview',
    },
    {
        name: 'Client companies',
        href: '/admin/companies',
        icon: Building2,
        key: 'companies',
    },
    {
        name: 'AI assistant',
        href: '/admin/ai-assistant',
        icon: Bot,
        key: 'ai-assistant',
    },
    {
        name: 'Automation rules',
        href: '/admin/automation',
        icon: Workflow,
        key: 'automation',
    },
    {
        name: 'Employees',
        href: '/admin/employees',
        icon: Contact,
        key: 'employees',
    },
    {
        name: 'Invoices',
        href: '/admin/invoices',
        icon: Receipt,
        key: 'invoices',
    },
    {
        name: 'Order Requests',
        href: '/admin/order-requests',
        icon: Inbox,
        key: 'order-requests',
    },
    {
        name: 'Sub Categories',
        href: '/admin/sub-categories',
        icon: Layers,
        key: 'sub-categories',
    },
    { name: 'Blogs', href: '/admin/blogs', icon: FileText, key: 'blogs' },
    { name: 'FAQs', href: '/admin/faqs', icon: HelpCircle, key: 'faqs' },
    {
        name: 'Job Listings',
        href: '/admin/job-listings',
        icon: Briefcase,
        key: 'job-listings',
    },
    {
        name: 'Job Applications',
        href: '/admin/job-applications',
        icon: FileUser,
        key: 'job-applications',
    },
    {
        name: 'Chat Archive',
        href: '/admin/chats',
        icon: MessageSquare,
        key: 'chats',
    },
    { name: 'Contacts', href: '/admin/contacts', icon: Mail, key: 'contacts' },
    { name: 'Brands', href: '/admin/brands', icon: Briefcase, key: 'brands' },
    { name: 'Admins', href: '/admin/users', icon: Users, key: 'users' },
    {
        name: 'Clients',
        href: '/admin/clients',
        icon: UserCheck,
        key: 'clients',
    },
    {
        name: 'Client Workflow (older)',
        href: '/admin/tasks',
        icon: Briefcase,
        key: 'tasks',
    },
    {
        name: 'Review Control',
        href: '/admin/client-reviews',
        icon: Star,
        key: 'client-reviews',
    },
    {
        name: 'Testimonials',
        href: '/admin/testimonials',
        icon: Star,
        key: 'testimonials',
    },
    {
        name: 'Website orders (older)',
        href: '/admin/orders',
        icon: ShoppingCart,
        key: 'orders',
    },
    {
        name: 'Website payments',
        href: '/admin/transactions',
        icon: ArrowLeftRight,
        key: 'transactions',
    },
    {
        name: 'Configuration',
        href: '/admin/configuration',
        icon: Settings,
        key: 'configuration',
    },
    {
        name: 'Subscriptions',
        href: '/admin/subscriptions',
        icon: Send,
        key: 'subscriptions',
    },
    {
        name: 'Meal Management',
        href: '/admin/meal-management',
        icon: UtensilsCrossed,
        key: 'meal-management',
    },
    {
        name: 'Emergency controls',
        href: '/admin/emergency',
        icon: Siren,
        key: 'emergency',
    },
    {
        name: 'Storage clean-up',
        href: '/admin/storage-cleanup',
        icon: HardDrive,
        // Mother-admin-only, like Pulse/Health/Horizon below (also enforced
        // by EnsureAdminHasPermission and the controller).
        key: 'storage-cleanup',
    },
    {
        name: 'Application Log',
        href: '/admin/application-log',
        icon: ScrollText,
        // Mother-admin-only (also enforced by EnsureAdminHasPermission and
        // the controller), but a normal Inertia page, so it opens in place.
        key: 'application-log',
    },
    {
        name: 'Pulse',
        href: '/pulse',
        icon: Activity,
        // Not a real AdminPermissions key (never appears in any admin's
        // permissions array) — visibility is enforced entirely by the
        // isMotherAdmin() check below, mirroring the server-side
        // Gate::define('viewPulse', ...) restriction to the mother admin
        // only. Deliberately excludes full_access admins too, unlike every
        // other item here.
        key: 'pulse',
    },
    {
        name: 'Health',
        href: '/health',
        icon: HeartPulse,
        // Same deal as Pulse above — mother-admin-only, enforced via
        // isMotherAdmin() below and the server-side viewHealth gate.
        key: 'health',
    },
    {
        name: 'Horizon',
        href: '/horizon',
        icon: Waypoints,
        // Same deal as Pulse/Health above — mother-admin-only, enforced via
        // isMotherAdmin() below and the server-side viewHorizon gate
        // (HorizonServiceProvider).
        key: 'horizon',
    },
];

/**
 * True only for a regular admin whose sole granted permission is
 * 'meal-management' — mirrors Admin::isMealManagementOnly() server-side.
 * Such admins never see the Dashboard nav item, since the dashboard route
 * itself redirects them straight into the meal-management section.
 */
function isMealManagementOnly(
    admin:
        | {
              is_super_admin?: boolean;
              full_access?: boolean;
              permissions?: string[] | null;
          }
        | undefined,
): boolean {
    if (admin?.is_super_admin || admin?.full_access) {
        return false;
    }

    const permissions = admin?.permissions ?? [];

    return permissions.length === 1 && permissions[0] === 'meal-management';
}

/**
 * Mirrors Admin::isMotherAdmin() server-side — used to hide the Pulse and
 * Health nav items from full_access admins, who otherwise pass every other
 * item's canAccessNavItem() check.
 */
function isMotherAdmin(
    admin: { is_super_admin?: boolean } | undefined,
): boolean {
    return admin?.is_super_admin === true;
}

/**
 * Nav keys that are (a) mother-admin-only, gated by the matching
 * viewPulse/viewHealth/viewHorizon server-side gate rather than an
 * AdminPermissions key, and (b) separate non-Inertia dashboards rendered as
 * plain <a> links below rather than Inertia <Link>s.
 */
const MOTHER_ADMIN_ONLY_EXTERNAL_KEYS = ['pulse', 'health', 'horizon'];

/**
 * Mother-admin-only nav keys that are normal Inertia pages (opened in place,
 * unlike MOTHER_ADMIN_ONLY_EXTERNAL_KEYS above). Visibility is gated the
 * same way as the list above; only how the link opens differs.
 */
const MOTHER_ADMIN_ONLY_KEYS = [
    'application-log',
    'storage-cleanup',
    'emergency',
];

/**
 * The module key the server's AdminSections registry uses for a nav item:
 * the Dashboard (null key) is 'dashboard' and the Leads group is 'leads';
 * everything else uses its own key.
 */
function sectionModuleKey(key: string | null): string {
    if (key === null) {
        return 'dashboard';
    }

    return key === LEADS_GROUP_KEY ? 'leads' : key;
}

function canAccessNavItem(
    admin:
        | {
              is_super_admin?: boolean;
              full_access?: boolean;
              permissions?: string[] | null;
          }
        | undefined,
    key: string | null,
): boolean {
    if (key === null) {
        return true;
    }

    if (admin?.is_super_admin || admin?.full_access) {
        return true;
    }

    return Array.isArray(admin?.permissions) && admin.permissions.includes(key);
}

export default function AdminLayout({
    children,
    title,
    fullWidth,
    hideSidebar = false,
}: AdminLayoutProps) {
    const page = usePage<SharedPageProps>();
    const { auth, flash } = page.props;
    const visibleNavItems = NAV_ITEMS.filter(
        (item) =>
            (item.key === LEADS_GROUP_KEY
                ? visibleLeadNavLinks(auth.user).length > 0
                : canAccessNavItem(auth.user, item.key)) &&
            !(item.key === null && isMealManagementOnly(auth.user)) &&
            (![
                ...MOTHER_ADMIN_ONLY_EXTERNAL_KEYS,
                ...MOTHER_ADMIN_ONLY_KEYS,
            ].includes(item.key ?? '') ||
                isMotherAdmin(auth.user)),
    );
    // Sidebar groups: one per section the admin holds a role for (shared by
    // the server from AdminSections), listing only the items they can use.
    const navGroups = (page.props.adminSections ?? [])
        .map((section) => ({
            section,
            items: visibleNavItems.filter((item) =>
                section.modules.some(
                    (module) => module.key === sectionModuleKey(item.key),
                ),
            ),
        }))
        .filter(
            (group) =>
                group.items.length > 0 &&
                group.section.key === page.props.activeSection,
        );
    const [sidebarOpen, setSidebarOpen] = useState(() => {
        if (window.innerWidth < 1024) {
            return false;
        }

        const stored = localStorage.getItem('cms-sidebar');

        return stored === null ? true : stored === 'open';
    });

    const sidebarVisible = sidebarOpen && !hideSidebar;

    const toggleSidebar = () => {
        setSidebarOpen((prev) => {
            const next = !prev;

            if (window.innerWidth >= 1024) {
                localStorage.setItem('cms-sidebar', next ? 'open' : 'closed');
            }

            return next;
        });
    };

    const [showToast, setShowToast] = useState(false);
    const [msgToast, setMsgToast] = useState<{ show: boolean; name?: string }>({
        show: false,
    });
    const msgToastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const [paymentToast, setPaymentToast] = useState<{
        show: boolean;
        name?: string | null;
        amount?: string | null;
        currency?: string | null;
        service?: string | null;
    }>({ show: false });
    const paymentToastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
        null,
    );
    const echoReady = useEchoReady();
    const [notificationCount, setNotificationCount] = useState(0);

    const isOnChatPage = page.url.startsWith(CHAT_PAGE_PATH);

    useEffect(() => {
        return router.on('navigate', (event) => {
            if (window.innerWidth < 1024) {
                setSidebarOpen(false);
            }

            if (event.detail.page.url.startsWith(CHAT_PAGE_PATH)) {
                setNotificationCount(0);
            }
        });
    }, []);

    const handleNewNotification = useCallback((senderName?: string) => {
        setNotificationCount((prev) => prev + 1);
        setMsgToast({ show: true, name: senderName });

        if (msgToastTimerRef.current) {
            clearTimeout(msgToastTimerRef.current);
        }

        msgToastTimerRef.current = setTimeout(
            () => setMsgToast({ show: false }),
            6000,
        );
    }, []);

    const handleNewPayment = useCallback((payload: PaymentReceivedPayload) => {
        setPaymentToast({ show: true, ...payload });

        if (paymentToastTimerRef.current) {
            clearTimeout(paymentToastTimerRef.current);
        }

        paymentToastTimerRef.current = setTimeout(
            () => setPaymentToast({ show: false }),
            6000,
        );
    }, []);

    useEffect(() => {
        document.body.classList.add('cms-active');

        return () => {
            document.body.classList.remove('cms-active');
        };
    }, []);

    useEffect(() => {
        if (!flash?.success) {
            return;
        }

        const showTimer = setTimeout(() => setShowToast(true), 0);
        const hideTimer = setTimeout(() => setShowToast(false), 4500);

        return () => {
            clearTimeout(showTimer);
            clearTimeout(hideTimer);
        };
    }, [flash]);

    return (
        <LazyMotion features={domMax}>
            <div className="relative min-h-screen overflow-x-hidden bg-[#03050d] font-sans text-slate-200 selection:bg-violet-500/30">
                {title && <Head title={`${title} — CMS`} />}

                <CmsLoadingOverlay />

                {/* ── Global ambient background ── */}
                <div className="pointer-events-none fixed inset-0 z-0">
                    <div
                        className="absolute inset-0 opacity-[0.035]"
                        style={{
                            backgroundImage:
                                'linear-gradient(rgba(139,92,246,1) 1px, transparent 1px), linear-gradient(90deg, rgba(139,92,246,1) 1px, transparent 1px)',
                            backgroundSize: '64px 64px',
                        }}
                    />
                    <div className="absolute -top-60 -left-60 h-[640px] w-[640px] rounded-full bg-violet-700/12 blur-[180px]" />
                    <div className="absolute -right-60 -bottom-60 h-[520px] w-[520px] rounded-full bg-cyan-700/8 blur-[160px]" />
                </div>

                {/* ── Echo / notification listener ── */}
                {echoReady && (
                    <NotificationListener
                        isOnChatPage={isOnChatPage}
                        onNewMessage={handleNewNotification}
                    />
                )}
                {echoReady && (
                    <PaymentNotificationListener
                        onNewPayment={handleNewPayment}
                    />
                )}

                {/* ── WhatsApp call box (anyone with a lead role) ── */}
                {canUseLeads(auth.user) && (
                    <Softphone adminId={auth.user.id} echoReady={echoReady} />
                )}

                {/* ── Toast notifications ── */}
                <AnimatePresence>
                    {showToast && flash?.success && (
                        <motion.div
                            key="toast-success"
                            initial={{ opacity: 0, y: -16, scale: 0.95 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{
                                opacity: 0,
                                y: -8,
                                scale: 0.95,
                                transition: { duration: 0.2 },
                            }}
                            className="fixed top-5 right-5 z-[200] flex max-w-sm min-w-[300px] items-start gap-3 overflow-hidden rounded-xl border border-emerald-500/25 bg-[#060c1a]/95 p-4 shadow-2xl backdrop-blur-xl"
                            style={{
                                boxShadow: '0 0 40px rgba(16,185,129,0.12)',
                            }}
                        >
                            <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-emerald-500/60 to-transparent" />
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15">
                                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                            </div>
                            <div className="min-w-0 flex-1">
                                <p className="font-mono text-[10px] tracking-[0.2em] text-emerald-400 uppercase">
                                    Success
                                </p>
                                <p className="mt-0.5 text-sm text-slate-200">
                                    {flash.success}
                                </p>
                            </div>
                            <button
                                aria-label="Close"
                                onClick={() => setShowToast(false)}
                                className="shrink-0 text-slate-500 hover:text-slate-300"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </motion.div>
                    )}
                    {flash?.error && (
                        <motion.div
                            key="toast-error"
                            initial={{ opacity: 0, y: -16, scale: 0.95 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{
                                opacity: 0,
                                scale: 0.95,
                                transition: { duration: 0.2 },
                            }}
                            className="fixed top-5 right-5 z-[200] flex max-w-sm min-w-[300px] items-start gap-3 overflow-hidden rounded-xl border border-red-500/25 bg-[#060c1a]/95 p-4 shadow-2xl backdrop-blur-xl"
                            style={{
                                boxShadow: '0 0 40px rgba(239,68,68,0.1)',
                            }}
                        >
                            <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-red-500/60 to-transparent" />
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-red-500/15">
                                <AlertCircle className="h-4 w-4 text-red-400" />
                            </div>
                            <div className="min-w-0 flex-1">
                                <p className="font-mono text-[10px] tracking-[0.2em] text-red-400 uppercase">
                                    Error
                                </p>
                                <p className="mt-0.5 text-sm text-slate-200">
                                    {flash.error}
                                </p>
                            </div>
                        </motion.div>
                    )}

                    {/* ── New message notification toast ── */}
                    {msgToast.show && (
                        <motion.div
                            key="toast-new-message"
                            initial={{ opacity: 0, x: 60, scale: 0.95 }}
                            animate={{ opacity: 1, x: 0, scale: 1 }}
                            exit={{
                                opacity: 0,
                                x: 60,
                                scale: 0.95,
                                transition: { duration: 0.25 },
                            }}
                            className="fixed top-20 right-5 z-[200] w-80 overflow-hidden rounded-xl border border-cyan-500/30 bg-[#060c1a]/98 shadow-2xl backdrop-blur-xl"
                            style={{
                                boxShadow:
                                    '0 0 50px rgba(6,182,212,0.18), 0 0 100px rgba(6,182,212,0.06)',
                            }}
                        >
                            <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-400/80 to-transparent" />
                            <div className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-violet-500/30 to-transparent" />
                            <Link
                                href={CHAT_PAGE_PATH}
                                onClick={() => setMsgToast({ show: false })}
                                className="flex items-start gap-3 p-4"
                            >
                                <div className="relative shrink-0">
                                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-cyan-500/15">
                                        <MessageSquare className="h-4 w-4 text-cyan-400" />
                                    </div>
                                    <span className="absolute -top-0.5 -right-0.5 flex h-2.5 w-2.5 items-center justify-center">
                                        <span className="absolute inline-flex h-2.5 w-2.5 animate-ping rounded-full bg-cyan-400 opacity-60" />
                                        <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-cyan-400" />
                                    </span>
                                </div>
                                <div className="min-w-0 flex-1">
                                    <p className="font-mono text-[9px] tracking-[0.25em] text-cyan-400/80 uppercase">
                                        Incoming Transmission
                                    </p>
                                    <p className="mt-0.5 text-sm font-medium text-white">
                                        {msgToast.name
                                            ? msgToast.name
                                            : 'A customer'}{' '}
                                        <span className="font-normal text-slate-300">
                                            sent a message
                                        </span>
                                    </p>
                                    <p className="mt-1.5 font-mono text-[9px] tracking-[0.18em] text-violet-400/60 uppercase">
                                        Tap to open channel →
                                    </p>
                                </div>
                            </Link>
                            <button
                                aria-label="Close"
                                onClick={() => setMsgToast({ show: false })}
                                className="absolute top-3 right-3 rounded p-0.5 text-slate-600 transition-colors hover:text-slate-300"
                            >
                                <X className="h-3.5 w-3.5" />
                            </button>
                        </motion.div>
                    )}

                    {/* ── New payment notification toast ── */}
                    {paymentToast.show && (
                        <motion.div
                            key="toast-new-payment"
                            initial={{ opacity: 0, x: 60, scale: 0.95 }}
                            animate={{ opacity: 1, x: 0, scale: 1 }}
                            exit={{
                                opacity: 0,
                                x: 60,
                                scale: 0.95,
                                transition: { duration: 0.25 },
                            }}
                            className="fixed top-48 right-5 z-[200] w-80 overflow-hidden rounded-xl border border-emerald-500/30 bg-[#060c1a]/98 shadow-2xl backdrop-blur-xl"
                            style={{
                                boxShadow:
                                    '0 0 50px rgba(16,185,129,0.18), 0 0 100px rgba(16,185,129,0.06)',
                            }}
                        >
                            <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-emerald-400/80 to-transparent" />
                            <div className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-violet-500/30 to-transparent" />
                            <Link
                                href="/admin/transactions"
                                onClick={() => setPaymentToast({ show: false })}
                                className="flex items-start gap-3 p-4"
                            >
                                <div className="relative shrink-0">
                                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/15">
                                        <DollarSign className="h-4 w-4 text-emerald-400" />
                                    </div>
                                    <span className="absolute -top-0.5 -right-0.5 flex h-2.5 w-2.5 items-center justify-center">
                                        <span className="absolute inline-flex h-2.5 w-2.5 animate-ping rounded-full bg-emerald-400 opacity-60" />
                                        <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-400" />
                                    </span>
                                </div>
                                <div className="min-w-0 flex-1">
                                    <p className="font-mono text-[9px] tracking-[0.25em] text-emerald-400/80 uppercase">
                                        Payment Received
                                    </p>
                                    <p className="mt-0.5 text-sm font-medium text-white">
                                        {paymentToast.name
                                            ? paymentToast.name
                                            : 'A customer'}{' '}
                                        <span className="font-normal text-slate-300">
                                            paid
                                        </span>{' '}
                                        {paymentToast.amount && (
                                            <span className="font-semibold text-emerald-400">
                                                {paymentToast.currency}{' '}
                                                {Number(
                                                    paymentToast.amount,
                                                ).toLocaleString()}
                                            </span>
                                        )}
                                    </p>
                                    {paymentToast.service && (
                                        <p className="mt-0.5 truncate text-xs text-slate-400">
                                            {paymentToast.service}
                                        </p>
                                    )}
                                    <p className="mt-1.5 font-mono text-[9px] tracking-[0.18em] text-violet-400/60 uppercase">
                                        Tap to view transaction →
                                    </p>
                                </div>
                            </Link>
                            <button
                                aria-label="Close"
                                onClick={() => setPaymentToast({ show: false })}
                                className="absolute top-3 right-3 rounded p-0.5 text-slate-600 transition-colors hover:text-slate-300"
                            >
                                <X className="h-3.5 w-3.5" />
                            </button>
                        </motion.div>
                    )}
                </AnimatePresence>

                {/* ── Mobile overlay ── */}
                <AnimatePresence>
                    {sidebarVisible && (
                        <motion.div
                            key="overlay"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm lg:hidden"
                            onClick={() => setSidebarOpen(false)}
                        />
                    )}
                </AnimatePresence>

                {/* ── Sidebar ── */}
                <div
                    className={`fixed inset-y-0 left-0 z-50 flex w-64 transform flex-col border-r border-violet-500/10 bg-[#03050d]/98 backdrop-blur-xl transition-transform duration-300 ease-in-out ${
                        sidebarVisible ? 'translate-x-0' : '-translate-x-full'
                    }`}
                >
                    {/* Sidebar inner grid */}
                    <div
                        className="pointer-events-none absolute inset-0 opacity-[0.03]"
                        style={{
                            backgroundImage:
                                'linear-gradient(rgba(139,92,246,1) 1px, transparent 1px), linear-gradient(90deg, rgba(139,92,246,1) 1px, transparent 1px)',
                            backgroundSize: '32px 32px',
                        }}
                    />
                    {/* Sidebar top glow */}
                    <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-violet-500/60 to-transparent" />

                    {/* Logo */}
                    <div className="relative flex h-16 shrink-0 items-center justify-between border-b border-violet-500/10 px-5">
                        <div className="flex items-center gap-3">
                            <div className="relative flex h-8 w-8 shrink-0 items-center justify-center">
                                <motion.div
                                    animate={{ rotate: 360 }}
                                    transition={{
                                        duration: 12,
                                        repeat: Infinity,
                                        ease: 'linear',
                                    }}
                                    className="absolute inset-0 rounded-lg border border-dashed border-violet-500/40"
                                />
                                <div className="absolute inset-0 rounded-lg bg-gradient-to-br from-violet-600/30 to-cyan-600/20" />
                                <img
                                    src="/favicon.ico"
                                    alt="Opticore"
                                    decoding="async"
                                    width={20}
                                    height={20}
                                    className="relative h-5 w-5 object-contain"
                                />
                            </div>
                            <div>
                                <p className="text-[11px] leading-tight font-bold tracking-[0.08em] text-white uppercase">
                                    Opticore Solutions
                                </p>
                                <p className="font-mono text-[9px] tracking-[0.22em] text-violet-400/60 uppercase">
                                    Limited
                                </p>
                            </div>
                        </div>
                        <button
                            aria-label="Close"
                            onClick={() => setSidebarOpen(false)}
                            className="text-slate-500 transition-colors hover:text-slate-200 lg:hidden"
                        >
                            <X className="h-5 w-5" />
                        </button>
                    </div>

                    {/* Navigation */}
                    <div className="relative flex-1 overflow-y-auto px-3 py-4">
                        <p className="mb-3 px-3 font-mono text-[9px] font-semibold tracking-[0.28em] text-violet-400/40 uppercase">
                            Navigation
                        </p>
                        <nav className="space-y-0.5">
                            <Link
                                href="/admin"
                                className={`group relative flex items-center rounded-lg border px-3 py-2.5 text-xs font-medium transition-all duration-200 ${
                                    page.url.split('?')[0] === '/admin' ||
                                    page.url.startsWith('/admin/sections')
                                        ? 'border-violet-500/30 bg-violet-500/20 text-violet-100'
                                        : 'border-transparent text-slate-500 hover:border-white/5 hover:bg-white/4 hover:text-slate-200'
                                }`}
                            >
                                <LayoutGrid className="mr-3 h-4 w-4 shrink-0 text-slate-600 group-hover:text-slate-400" />
                                <span className="truncate font-mono text-xs tracking-[0.04em]">
                                    Back to sections
                                </span>
                            </Link>
                            {navGroups.map((group) => (
                                <div key={group.section.key} className="pt-3">
                                    <Link
                                        href={`/admin/sections/${group.section.key}`}
                                        className="mb-1 block px-3 font-mono text-[9px] font-semibold tracking-[0.22em] text-violet-400/50 uppercase transition-colors hover:text-violet-300"
                                    >
                                        {group.section.label}
                                    </Link>
                                    <div className="space-y-0.5">
                                        {group.items.map((item) => {
                                            const currentPath =
                                                page.url.split('?')[0];

                                            if (item.key === LEADS_GROUP_KEY) {
                                                return (
                                                    <LeadNavGroup
                                                        key={item.key}
                                                        admin={auth.user}
                                                        currentPath={
                                                            currentPath
                                                        }
                                                    />
                                                );
                                            }

                                            const active =
                                                currentPath.startsWith(
                                                    item.href,
                                                ) &&
                                                (item.href !== '/admin' ||
                                                    currentPath === '/admin');
                                            const linkClassName = `group relative flex items-center rounded-lg px-3 py-2.5 text-xs font-medium transition-all duration-200 ${
                                                active
                                                    ? 'border border-violet-500/30 bg-violet-500/20 text-violet-100'
                                                    : 'border border-transparent text-slate-500 hover:border-white/5 hover:bg-white/4 hover:text-slate-200'
                                            }`;
                                            const linkContent = (
                                                <>
                                                    {active && (
                                                        <div className="absolute top-1/2 left-0 h-4 w-0.5 -translate-y-1/2 rounded-full bg-gradient-to-b from-violet-400 to-cyan-400" />
                                                    )}
                                                    <item.icon
                                                        className={`mr-3 h-4 w-4 shrink-0 transition-colors ${
                                                            active
                                                                ? 'text-violet-400'
                                                                : 'text-slate-600 group-hover:text-slate-400'
                                                        }`}
                                                    />
                                                    <span className="truncate font-mono text-xs tracking-[0.04em]">
                                                        {item.name}
                                                    </span>
                                                    {item.href ===
                                                        CHAT_PAGE_PATH &&
                                                        notificationCount > 0 &&
                                                        !isOnChatPage && (
                                                            <span className="relative ml-auto flex h-3 w-3 shrink-0 items-center justify-center">
                                                                <span className="absolute inline-flex h-3 w-3 animate-ping rounded-full bg-rose-400 opacity-60" />
                                                                <span
                                                                    className="relative inline-flex h-2 w-2 rounded-full bg-rose-500"
                                                                    style={{
                                                                        boxShadow:
                                                                            '0 0 8px rgba(244,63,94,1), 0 0 16px rgba(244,63,94,0.5)',
                                                                    }}
                                                                />
                                                            </span>
                                                        )}
                                                </>
                                            );

                                            // Pulse/Health/Horizon are separate
                                            // non-Inertia dashboards (Livewire, a plain
                                            // Blade view, and Horizon's own Vue SPA
                                            // respectively) — Inertia's <Link> expects
                                            // an X-Inertia JSON response and breaks on
                                            // them, so these get a plain browser
                                            // navigation (new tab, so CMS SPA state
                                            // isn't lost).
                                            if (
                                                MOTHER_ADMIN_ONLY_EXTERNAL_KEYS.includes(
                                                    item.key ?? '',
                                                )
                                            ) {
                                                return (
                                                    <a
                                                        key={item.name}
                                                        href={item.href}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className={
                                                            linkClassName
                                                        }
                                                    >
                                                        {linkContent}
                                                    </a>
                                                );
                                            }

                                            return (
                                                <Link
                                                    key={item.name}
                                                    href={item.href}
                                                    className={linkClassName}
                                                >
                                                    {linkContent}
                                                </Link>
                                            );
                                        })}
                                    </div>
                                </div>
                            ))}
                        </nav>
                    </div>

                    {/* Sidebar footer */}
                    <div className="relative shrink-0 border-t border-violet-500/10 p-4">
                        {/* System status */}
                        <div className="mb-3 flex items-center gap-2 px-1">
                            <motion.div
                                animate={{ opacity: [1, 0.3, 1] }}
                                transition={{ duration: 1.8, repeat: Infinity }}
                                className="h-1.5 w-1.5 rounded-full bg-green-400"
                            />
                            <span className="font-mono text-[9px] tracking-[0.2em] text-green-400/70 uppercase">
                                System Online
                            </span>
                        </div>

                        {/* User info */}
                        <div className="mb-2 flex items-center gap-3 rounded-lg border border-white/5 bg-white/4 px-3 py-2.5">
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-violet-600 to-cyan-600 text-xs font-bold text-white">
                                {auth.user?.name?.charAt(0)?.toUpperCase() ||
                                    'A'}
                            </div>
                            <div className="min-w-0 flex-1">
                                <p className="truncate text-xs font-semibold text-white">
                                    {auth.user?.name || 'Admin User'}
                                </p>
                                <p className="font-mono text-[9px] tracking-wide text-violet-400/60 uppercase">
                                    Administrator
                                </p>
                            </div>
                        </div>

                        <Link
                            href={adminRoutes.logout.url()}
                            method="post"
                            as="button"
                            className="flex w-full items-center justify-center gap-2 rounded-lg border border-red-500/10 bg-red-500/5 py-2 text-xs font-medium text-red-400/70 transition-all hover:border-red-500/25 hover:bg-red-500/10 hover:text-red-400"
                        >
                            <LogOut className="h-3.5 w-3.5" />
                            Sign Out
                        </Link>
                    </div>
                </div>

                {/* ── Main area ── */}
                <div
                    className={`relative z-10 flex min-h-screen flex-col transition-all duration-300 ease-in-out ${sidebarVisible ? 'lg:pl-64' : 'lg:pl-0'}`}
                >
                    {/* Header */}
                    <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-4 border-b border-violet-500/10 bg-[#03050d]/90 px-4 backdrop-blur-xl sm:px-6 lg:px-8">
                        <div className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-violet-500/20 to-transparent" />

                        {!hideSidebar && (
                            <button
                                type="button"
                                className="-m-2 rounded-lg p-2 text-slate-500 transition-colors hover:text-slate-200"
                                onClick={toggleSidebar}
                            >
                                <span className="sr-only">Toggle sidebar</span>
                                <Menu className="h-5 w-5" />
                            </button>
                        )}

                        {/* Breadcrumb / page indicator */}
                        <div className="hidden items-center gap-2 lg:flex">
                            <span className="font-mono text-[10px] tracking-[0.2em] text-violet-400/40 uppercase">
                                CMS
                            </span>
                            {title && (
                                <>
                                    <span className="text-violet-500/30">
                                        ›
                                    </span>
                                    <span className="font-mono text-[10px] tracking-[0.15em] text-violet-400/60 uppercase">
                                        {title}
                                    </span>
                                </>
                            )}
                        </div>

                        <div className="flex flex-1 items-center justify-end gap-4">
                            {canUseLeads(auth.user) && <CallAlertsButton />}
                            <AdminNotificationBell
                                adminId={auth.user.id}
                                echoReady={echoReady}
                                showSupport={canAccessNavItem(
                                    auth.user,
                                    'customer-conversations',
                                )}
                                showLeads={canUseLeads(auth.user)}
                                chatCount={notificationCount}
                                isOnChatPage={isOnChatPage}
                                chatPagePath={CHAT_PAGE_PATH}
                            />
                            {hideSidebar && (
                                // The sign-out button normally lives in the
                                // sidebar footer, which is hidden here.
                                <Link
                                    href={adminRoutes.logout.url()}
                                    method="post"
                                    as="button"
                                    className="flex items-center gap-2 rounded-lg border border-red-500/10 bg-red-500/5 px-3 py-1.5 text-xs font-medium text-red-400/70 transition-all hover:border-red-500/25 hover:bg-red-500/10 hover:text-red-400"
                                >
                                    <LogOut className="h-3.5 w-3.5" />
                                    Sign Out
                                </Link>
                            )}
                        </div>
                    </header>

                    {/* Page content */}
                    <IdleLock />
                    <main className="flex-1 py-6 md:py-8">
                        <div
                            className={`mx-auto px-4 sm:px-6 lg:px-8 ${fullWidth ? 'max-w-full' : 'max-w-7xl'}`}
                        >
                            {children}
                        </div>
                    </main>
                </div>
            </div>
        </LazyMotion>
    );
}
