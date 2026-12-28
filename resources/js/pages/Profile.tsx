import type { CompanyInfo } from '@/components/Profile/CompanyCard';
import type { SharedPageProps } from '@/types';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { m as motion } from 'framer-motion';
import {
    ArrowRight,
    BadgeCheck,
    Bell,
    Briefcase,
    Calendar,
    Check,
    CheckCircle,
    ChevronLeft,
    ChevronRight,
    Clock,
    Copy,
    CreditCard,
    Download,
    FileText,
    Hash,
    Loader2,
    Mail,
    MapPin,
    Package,
    Phone,
    Receipt,
    Settings,
    Shield,
    ShoppingBag,
    Sparkles,
    ToggleLeft,
    ToggleRight,
    Trash2,
    User,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
    deleteAccount,
    update as profileUpdate,
    updatePassword,
    updatePreferences,
} from '@/actions/App/Http/Controllers/ProfileController';
import { clientLayout } from '@/cms-glass/ClientGlass';
import RealtimeTableListener from '@/components/Admin/RealtimeTableListener';
import CompanyCard from '@/components/Profile/CompanyCard';
import { Button } from '@/components/UI/Button';
import { Input } from '@/components/UI/input';
import { Label } from '@/components/UI/label';
import Modal, { ModalBody, ModalFooter } from '@/components/UI/Modal';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/UI/tabs';
import useEchoReady from '@/hooks/useEchoReady';
import { money } from '@/lib/money';
import ordersRoutes from '@/routes/orders';

interface WorkflowTask {
    id: number;
    task_name: string;
    category: string;
    sub_category: string | null;
    order_number: string | null;
    date: string | null;
    state: 'pending' | 'in progress' | 'delivered';
    image_url: string | null;
}

interface Order {
    id: number;
    order_number: string | null;
    invoice_number: string | null;
    category: string | null;
    sub_category: string | null;
    amount: string;
    currency: string | null;
    transaction_id: string;
    date: string | null;
}

interface PendingOrder {
    id: string;
    service: string;
    plan: string;
    amount: string;
    currency: string;
    date: string | null;
    checkout_url: string;
}

interface Paginated<T> {
    data: T[];
    current_page: number;
    last_page: number;
    total: number;
    per_page: number;
}

interface Props {
    canSelfDelete?: boolean;
    tasks: Paginated<WorkflowTask>;
    orders: Paginated<Order>;
    pendingOrders: PendingOrder[];
    notifyOrderUpdates: boolean;
    emailDigest?: boolean;
    deletionStatus?: string | null;
    notifySecurityAlerts: boolean;
    notifyPromotionalEmails: boolean;
    isSocialAccount: boolean;
    company?: CompanyInfo | null;
}

const TASK_STATE_STYLES: Record<
    WorkflowTask['state'],
    {
        label: string;
        className: string;
        icon: React.ComponentType<{ className?: string }>;
    }
> = {
    pending: {
        label: 'Pending',
        className: 'bg-yellow-500/10 text-yellow-500',
        icon: Clock,
    },
    'in progress': {
        label: 'In Progress',
        className: 'bg-blue-500/10 text-blue-500',
        icon: Loader2,
    },
    delivered: {
        label: 'Delivered',
        className: 'bg-emerald-500/10 text-emerald-500',
        icon: CheckCircle,
    },
};

const fadeUp = {
    hidden: { opacity: 0, y: 20 },
    visible: {
        opacity: 1,
        y: 0,
        transition: {
            duration: 0.5,
            ease: [0.22, 1, 0.36, 1] as [number, number, number, number],
        },
    },
};

const stagger = {
    hidden: {},
    visible: { transition: { staggerChildren: 0.1 } },
};

function useCountUp(target: number, active: boolean, duration = 900) {
    const [value, setValue] = useState(0);

    useEffect(() => {
        if (!active) {
            return;
        }

        let frame: number;
        const start = performance.now();

        const tick = (now: number) => {
            const progress = Math.min((now - start) / duration, 1);
            const eased = 1 - Math.pow(1 - progress, 3);
            setValue(target * eased);

            if (progress < 1) {
                frame = requestAnimationFrame(tick);
            }
        };

        frame = requestAnimationFrame(tick);

        return () => cancelAnimationFrame(frame);
    }, [target, active, duration]);

    return value;
}

const SUCCESS_SPARKLES = [
    { style: { top: '-14%', left: '18%' }, delay: 0.5, size: 'h-3 w-3' },
    { style: { top: '6%', right: '-12%' }, delay: 0.7, size: 'h-2.5 w-2.5' },
    { style: { bottom: '-10%', left: '38%' }, delay: 0.9, size: 'h-2 w-2' },
];

const PENDING_ORDERS_PER_PAGE = 3;

// The Workflow/Orders tabs paginate via partial Inertia reloads (`only:
// ['tasks']` / `['orders']`), which deliberately never re-send `flash` — so
// `flash.payment_success` stays truthy in the client's cached props for the
// rest of this page's lifetime, even though the server-side session value is
// long gone. Tracking dismissal in sessionStorage (keyed by tran_id, not just
// a plain boolean) survives that stale prop instead of trusting it.
function paymentModalDismissed(tranId: string | undefined): boolean {
    if (!tranId || typeof window === 'undefined') {
        return false;
    }

    return (
        sessionStorage.getItem(`payment-success-dismissed:${tranId}`) === '1'
    );
}

function Pagination({
    page,
    totalPages,
    onPageChange,
}: {
    page: number;
    totalPages: number;
    onPageChange: (page: number) => void;
}) {
    if (totalPages <= 1) {
        return null;
    }

    return (
        <div className="flex items-center justify-center gap-3 pt-2">
            <button
                aria-label="Previous"
                type="button"
                onClick={() => onPageChange(Math.max(1, page - 1))}
                disabled={page === 1}
                className="neo-btn-ghost flex h-8 w-8 items-center justify-center rounded-lg text-zinc-600 transition-all hover:scale-105 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:scale-100 dark:text-zinc-300"
            >
                <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="text-xs font-bold text-theme-muted">
                Page {page} of {totalPages}
            </span>
            <button
                aria-label="Next"
                type="button"
                onClick={() => onPageChange(Math.min(totalPages, page + 1))}
                disabled={page === totalPages}
                className="neo-btn-ghost flex h-8 w-8 items-center justify-center rounded-lg text-zinc-600 transition-all hover:scale-105 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:scale-100 dark:text-zinc-300"
            >
                <ChevronRight className="h-4 w-4" />
            </button>
        </div>
    );
}

function WorkflowTaskCard({ task }: { task: WorkflowTask }) {
    const stateInfo = TASK_STATE_STYLES[task.state];
    const StateIcon = stateInfo.icon;

    const formattedDate = task.date
        ? new Date(task.date).toLocaleDateString('en-US', {
              year: 'numeric',
              month: 'long',
              day: 'numeric',
          })
        : null;

    return (
        <motion.div
            variants={fadeUp}
            className="neo-panel relative overflow-hidden rounded-xl p-2.5 sm:rounded-2xl sm:p-4"
        >
            <div className="flex items-center gap-2.5 sm:gap-3">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-gradient-to-b from-violet-400/15 to-violet-600/15 text-violet-500 shadow-[0_2px_8px_rgba(139,92,246,0.15),inset_0_0_0_1px_rgba(139,92,246,0.2),inset_0_1px_1px_rgba(255,255,255,0.4)] sm:h-10 sm:w-10 sm:rounded-xl dark:shadow-[0_2px_8px_rgba(139,92,246,0.1),inset_0_0_0_1px_rgba(139,92,246,0.25),inset_0_1px_1px_rgba(255,255,255,0.12)]">
                    {task.image_url ? (
                        <img
                            src={task.image_url}
                            alt={task.task_name}
                            loading="lazy"
                            decoding="async"
                            className="h-full w-full object-cover"
                        />
                    ) : (
                        <Package className="h-3.5 w-3.5 sm:h-5 sm:w-5" />
                    )}
                </div>

                <div className="min-w-0 flex-1">
                    <div className="flex items-baseline gap-1.5">
                        <div className="truncate text-xs font-bold text-theme sm:text-sm">
                            {task.task_name}
                        </div>
                        {task.order_number && (
                            <div className="hidden font-mono text-xs text-theme-muted sm:block">
                                {task.order_number}
                            </div>
                        )}
                    </div>
                    <div className="flex items-center gap-x-2 text-[10px] text-theme-muted capitalize sm:text-xs">
                        <span className="truncate">
                            {task.category.replace(/-/g, ' ')}
                            {task.sub_category ? ` · ${task.sub_category}` : ''}
                        </span>
                        {formattedDate && (
                            <span className="hidden items-center gap-1 normal-case sm:flex">
                                <Calendar className="h-3 w-3 text-cyan-500" />
                                {formattedDate}
                            </span>
                        )}
                    </div>
                </div>

                <span
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-0.5 text-[9px] font-bold uppercase sm:px-3 sm:py-1 sm:text-[10px] ${stateInfo.className}`}
                >
                    <StateIcon className="hidden h-2.5 w-2.5 sm:block" />
                    {stateInfo.label}
                </span>
            </div>
        </motion.div>
    );
}

function OrderCard({ order }: { order: Order }) {
    const formattedDate = order.date
        ? new Date(order.date).toLocaleDateString('en-US', {
              year: 'numeric',
              month: 'long',
              day: 'numeric',
          })
        : null;

    const serviceName =
        order.sub_category ??
        (order.category
            ? order.category.replace(/-/g, ' ')
            : 'Digital Service');

    return (
        <motion.div
            variants={fadeUp}
            className="neo-panel relative overflow-hidden rounded-xl p-2.5 sm:rounded-2xl sm:p-4"
        >
            <div className="flex items-center gap-2.5 sm:gap-3">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-b from-cyan-400/15 to-cyan-600/15 text-cyan-500 shadow-[0_2px_8px_rgba(6,182,212,0.15),inset_0_0_0_1px_rgba(6,182,212,0.2),inset_0_1px_1px_rgba(255,255,255,0.4)] sm:h-10 sm:w-10 sm:rounded-xl dark:shadow-[0_2px_8px_rgba(6,182,212,0.1),inset_0_0_0_1px_rgba(6,182,212,0.25),inset_0_1px_1px_rgba(255,255,255,0.12)]">
                    <FileText className="h-3.5 w-3.5 sm:h-5 sm:w-5" />
                </div>

                <div className="min-w-0 flex-1">
                    <div className="flex items-baseline gap-1.5">
                        <div className="truncate text-xs font-bold text-theme capitalize sm:text-sm">
                            {serviceName}
                        </div>
                        <div className="hidden font-mono text-xs text-theme-muted sm:block">
                            {order.order_number}
                        </div>
                    </div>
                    <div className="flex items-center gap-2 text-[10px] text-theme-muted sm:text-xs">
                        <span className="flex items-center gap-1">
                            <CreditCard className="h-2.5 w-2.5 text-cyan-500 sm:h-3 sm:w-3" />
                            {order.currency} {money(order.amount)}
                        </span>
                        {formattedDate && (
                            <span className="hidden items-center gap-1 sm:flex">
                                <Calendar className="h-3 w-3 text-cyan-500" />
                                {formattedDate}
                            </span>
                        )}
                    </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[9px] font-bold text-emerald-500 sm:px-3 sm:py-1 sm:text-[10px]">
                        <CheckCircle className="hidden h-2.5 w-2.5 sm:block" />
                        Paid
                    </span>
                    {order.invoice_number && (
                        <a
                            href={ordersRoutes.invoice.url({
                                transaction: order.id,
                            })}
                            download={`Invoice-${order.invoice_number}.pdf`}
                            className="neo-btn-ghost flex h-6 w-fit items-center rounded-lg px-1.5 text-[9px] font-bold text-zinc-600 transition-all hover:scale-105 sm:h-7 sm:px-2 dark:text-zinc-300"
                        >
                            <Download className="h-3 w-3 text-cyan-500 sm:mr-1.5" />
                            <span className="hidden sm:inline">
                                Download Invoice
                            </span>
                        </a>
                    )}
                </div>
            </div>
        </motion.div>
    );
}

function PendingOrderCard({ order }: { order: PendingOrder }) {
    const formattedDate = order.date
        ? new Date(order.date).toLocaleDateString('en-US', {
              year: 'numeric',
              month: 'long',
              day: 'numeric',
          })
        : null;

    return (
        <Link href={order.checkout_url} className="block">
            <motion.div
                variants={fadeUp}
                className="neo-panel group relative cursor-pointer overflow-hidden rounded-xl p-2.5 sm:rounded-2xl sm:p-4"
            >
                <div className="flex items-center gap-2.5 sm:gap-3">
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-b from-amber-400/15 to-amber-600/15 text-amber-500 shadow-[0_2px_8px_rgba(245,158,11,0.15),inset_0_0_0_1px_rgba(245,158,11,0.2),inset_0_1px_1px_rgba(255,255,255,0.4)] sm:h-10 sm:w-10 sm:rounded-xl dark:shadow-[0_2px_8px_rgba(245,158,11,0.1),inset_0_0_0_1px_rgba(245,158,11,0.25),inset_0_1px_1px_rgba(255,255,255,0.12)]">
                        <Clock className="h-3.5 w-3.5 sm:h-5 sm:w-5" />
                    </div>

                    <div className="min-w-0 flex-1">
                        <div className="flex items-baseline gap-1.5">
                            <div className="truncate text-xs font-bold text-theme capitalize sm:text-sm">
                                {order.service}
                            </div>
                            <div className="shrink-0 text-[10px] text-theme-muted sm:text-xs">
                                {order.plan}
                            </div>
                        </div>
                        <div className="flex items-center gap-2 text-[10px] text-theme-muted sm:text-xs">
                            <span className="flex items-center gap-1">
                                <CreditCard className="h-2.5 w-2.5 text-amber-500 sm:h-3 sm:w-3" />
                                {order.currency} {money(order.amount)}
                            </span>
                            {formattedDate && (
                                <span className="hidden items-center gap-1 sm:flex">
                                    <Calendar className="h-3 w-3 text-amber-500" />
                                    {formattedDate}
                                </span>
                            )}
                        </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/10 px-2 py-0.5 text-[9px] font-bold text-amber-500 sm:px-3 sm:py-1 sm:text-[10px]">
                            <Clock className="hidden h-2.5 w-2.5 sm:block" />
                            <span className="sm:hidden">Pending</span>
                            <span className="hidden sm:inline">
                                Awaiting Payment
                            </span>
                        </span>
                        <span className="neo-btn-ghost hidden h-7 w-fit items-center rounded-lg px-2 text-[9px] font-bold text-zinc-600 transition-all group-hover:scale-105 sm:flex dark:text-zinc-300">
                            Proceed to Checkout
                            <ArrowRight className="ml-1.5 h-3 w-3 text-amber-500" />
                        </span>
                        <ArrowRight className="h-3.5 w-3.5 text-amber-500 sm:hidden" />
                    </div>
                </div>
            </motion.div>
        </Link>
    );
}

export default function Profile() {
    const {
        auth,
        flash,
        tasks,
        orders,
        pendingOrders = [],
        notifyOrderUpdates = true,
        emailDigest = false,
        deletionStatus = null,
        notifySecurityAlerts = true,
        notifyPromotionalEmails = false,
        isSocialAccount = false,
        company = null,
        canSelfDelete = true,
    } = usePage<SharedPageProps & Props>().props;

    const searchParams = new URLSearchParams(window.location.search);
    const requestedTab = searchParams.get('tab') ?? 'overview';
    const initialTab =
        isSocialAccount && requestedTab === 'security'
            ? 'overview'
            : requestedTab;

    const [promoEmails, setPromoEmails] = useState(notifyPromotionalEmails);
    const [orderUpdates, setOrderUpdates] = useState(notifyOrderUpdates);
    const [digest, setDigest] = useState(emailDigest);
    const [securityAlerts, setSecurityAlerts] = useState(notifySecurityAlerts);
    const [paymentModalOpen, setPaymentModalOpen] = useState(
        () =>
            !!flash?.payment_success &&
            !paymentModalDismissed(flash.payment_success.tran_id),
    );
    // Remember the dismissal by transaction, so a stale flash prop cannot reopen it.
    const dismissPaymentModal = () => {
        const tranId = flash?.payment_success?.tran_id;

        if (tranId) {
            sessionStorage.setItem(`payment-success-dismissed:${tranId}`, '1');
        }

        setPaymentModalOpen(false);
    };
    const animatedAmount = useCountUp(
        flash?.payment_success ? parseFloat(flash.payment_success.amount) : 0,
        !!flash?.payment_success && paymentModalOpen,
    );
    const [deleteModalOpen, setDeleteModalOpen] = useState(false);
    const [removalOpen, setRemovalOpen] = useState(false);
    const [tranIdCopied, setTranIdCopied] = useState(false);

    // Unlike the other two toggles, this one can also change from outside its
    // own click handler (footer newsletter form, admin removing a subscriber),
    // delivered via the realtime partial reload below — keep local state synced.
    useEffect(() => {
        setPromoEmails(notifyPromotionalEmails);
    }, [notifyPromotionalEmails]);

    const {
        data: deleteData,
        setData: setDeleteData,
        delete: deleteSubmit,
        processing: deleteProcessing,
        errors: deleteErrors,
        reset: deleteReset,
    } = useForm({ password: '' });
    const [pendingOrderPage, setPendingOrderPage] = useState(1);
    const echoReady = useEchoReady();

    const pendingOrderTotalPages = Math.max(
        1,
        Math.ceil(pendingOrders.length / PENDING_ORDERS_PER_PAGE),
    );
    const currentPendingOrderPage = Math.min(
        pendingOrderPage,
        pendingOrderTotalPages,
    );
    const paginatedPendingOrders = pendingOrders.slice(
        (currentPendingOrderPage - 1) * PENDING_ORDERS_PER_PAGE,
        currentPendingOrderPage * PENDING_ORDERS_PER_PAGE,
    );

    function navigateTasks(page: number) {
        const params = new URLSearchParams(window.location.search);
        params.set('tasks_page', String(page));
        router.get('/profile', Object.fromEntries(params), {
            preserveState: true,
            preserveScroll: true,
            only: ['tasks'],
        });
    }

    function navigateOrders(page: number) {
        const params = new URLSearchParams(window.location.search);
        params.set('orders_page', String(page));
        router.get('/profile', Object.fromEntries(params), {
            preserveState: true,
            preserveScroll: true,
            only: ['orders'],
        });
    }

    const { data, setData, put, processing, wasSuccessful } = useForm({
        name: auth.user?.name ?? '',
        phone_number: (auth.user?.phone_number as string) ?? '',
        address: (auth.user?.address as string) ?? '',
        country: (auth.user?.country as string) ?? '',
    });

    const {
        data: pwData,
        setData: setPwData,
        put: pwPut,
        processing: pwProcessing,
        wasSuccessful: pwWasSuccessful,
        errors: pwErrors,
        reset: pwReset,
    } = useForm({
        current_password: '',
        password: '',
        password_confirmation: '',
    });

    return (
        <>
            <Head>
                <title>My Profile</title>
                <meta name="robots" content="noindex, nofollow" />
            </Head>

            {echoReady && auth.user && (
                <>
                    <RealtimeTableListener
                        channel={`App.Models.User.${auth.user.id}`}
                        event="TaskUpdated"
                        only={['tasks']}
                    />
                    <RealtimeTableListener
                        channel={`App.Models.User.${auth.user.id}`}
                        event="PromotionalEmailPreferenceUpdated"
                        only={['notifyPromotionalEmails']}
                    />
                    <RealtimeTableListener
                        channel={`App.Models.User.${auth.user.id}`}
                        event="PendingPaymentDeleted"
                        only={['pendingOrders']}
                    />
                </>
            )}

            <div className="relative min-h-screen pb-24">
                <div className="pointer-events-none absolute top-0 right-0 h-[600px] w-[600px] bg-radial from-cyan-500/5 to-transparent" />
                <div className="pointer-events-none absolute bottom-0 left-0 h-[600px] w-[600px] bg-radial from-violet-600/5 to-transparent" />

                <div className="relative mx-auto max-w-5xl px-4 py-6 sm:px-6 md:py-8 lg:px-8">
                    <motion.div
                        variants={stagger}
                        initial="hidden"
                        animate="visible"
                        className="space-y-10"
                    >
                        {/* Payment Success Modal */}
                        {flash?.payment_success &&
                            (() => {
                                const paidOrder = (orders?.data ?? []).find(
                                    (order) =>
                                        order.transaction_id ===
                                        flash.payment_success?.tran_id,
                                );

                                return (
                                    <Modal
                                        accent="emerald"
                                        open={paymentModalOpen}
                                        title="Payment Successful"
                                        onClose={dismissPaymentModal}
                                    >
                                        <ModalBody className="space-y-7">
                                            <div className="flex flex-col items-center gap-5 text-center">
                                                <motion.div
                                                    initial={{
                                                        scale: 0.5,
                                                        opacity: 0,
                                                    }}
                                                    animate={{
                                                        scale: 1,
                                                        opacity: 1,
                                                    }}
                                                    transition={{
                                                        type: 'spring',
                                                        stiffness: 260,
                                                        damping: 18,
                                                    }}
                                                    className="relative flex h-20 w-20 items-center justify-center"
                                                >
                                                    <motion.span
                                                        aria-hidden
                                                        className="absolute inset-[-8px] rounded-full opacity-80"
                                                        style={{
                                                            background:
                                                                'conic-gradient(from 0deg, transparent, rgba(16,185,129,0.55), transparent 65%)',
                                                            maskImage:
                                                                'radial-gradient(closest-side, transparent 76%, black 78%)',
                                                            WebkitMaskImage:
                                                                'radial-gradient(closest-side, transparent 76%, black 78%)',
                                                        }}
                                                        animate={{
                                                            rotate: 360,
                                                        }}
                                                        transition={{
                                                            duration: 6,
                                                            repeat: Infinity,
                                                            ease: 'linear',
                                                        }}
                                                    />
                                                    <motion.span
                                                        aria-hidden
                                                        className="absolute inset-0 rounded-full bg-emerald-500/20"
                                                        animate={{
                                                            scale: [
                                                                1, 1.5, 1.5,
                                                            ],
                                                            opacity: [
                                                                0.5, 0, 0,
                                                            ],
                                                        }}
                                                        transition={{
                                                            duration: 1.8,
                                                            repeat: Infinity,
                                                            ease: 'easeOut',
                                                        }}
                                                    />
                                                    {SUCCESS_SPARKLES.map(
                                                        (sparkle, index) => (
                                                            <motion.span
                                                                key={index}
                                                                aria-hidden
                                                                className="absolute"
                                                                style={
                                                                    sparkle.style
                                                                }
                                                                initial={{
                                                                    opacity: 0,
                                                                    scale: 0.3,
                                                                }}
                                                                animate={{
                                                                    opacity: [
                                                                        0, 1, 0,
                                                                    ],
                                                                    scale: [
                                                                        0.3, 1,
                                                                        0.6,
                                                                    ],
                                                                    y: [
                                                                        0, -6,
                                                                        -10,
                                                                    ],
                                                                }}
                                                                transition={{
                                                                    duration: 1.4,
                                                                    delay: sparkle.delay,
                                                                    ease: 'easeOut',
                                                                }}
                                                            >
                                                                <Sparkles
                                                                    className={`${sparkle.size} text-emerald-400`}
                                                                />
                                                            </motion.span>
                                                        ),
                                                    )}
                                                    <div className="relative flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/10 ring-1 ring-emerald-500/30">
                                                        <CheckCircle className="drop-icon-emerald h-9 w-9 text-emerald-500" />
                                                    </div>
                                                </motion.div>
                                                <div>
                                                    <p className="bg-gradient-to-br from-emerald-600 to-teal-600 bg-clip-text text-4xl font-black tracking-tight text-transparent dark:from-emerald-400 dark:to-cyan-300">
                                                        {
                                                            flash
                                                                .payment_success
                                                                .currency
                                                        }{' '}
                                                        {Math.round(
                                                            animatedAmount,
                                                        ).toLocaleString()}
                                                    </p>
                                                    <p className="mt-2 text-sm text-theme-muted">
                                                        Payment confirmed —
                                                        invoice sent to your
                                                        email.
                                                    </p>
                                                </div>
                                            </div>

                                            <div className="space-y-2.5 rounded-2xl border border-theme bg-theme-surface p-4">
                                                <div className="flex items-center justify-between text-xs">
                                                    <span className="flex items-center gap-1.5 text-theme-muted">
                                                        <Receipt className="h-3.5 w-3.5" />
                                                        Invoice
                                                    </span>
                                                    <span className="font-mono font-semibold text-theme">
                                                        #
                                                        {
                                                            flash
                                                                .payment_success
                                                                .invoice_number
                                                        }
                                                    </span>
                                                </div>
                                                <div className="h-px bg-theme-surface-hover" />
                                                <div className="flex items-center justify-between text-xs">
                                                    <span className="flex items-center gap-1.5 text-theme-muted">
                                                        <Hash className="h-3.5 w-3.5" />
                                                        Transaction ID
                                                    </span>
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            const tranId =
                                                                flash
                                                                    .payment_success
                                                                    ?.tran_id;

                                                            if (!tranId) {
                                                                return;
                                                            }

                                                            void navigator.clipboard
                                                                .writeText(
                                                                    tranId,
                                                                )
                                                                .then(() => {
                                                                    setTranIdCopied(
                                                                        true,
                                                                    );
                                                                    setTimeout(
                                                                        () =>
                                                                            setTranIdCopied(
                                                                                false,
                                                                            ),
                                                                        1500,
                                                                    );
                                                                });
                                                        }}
                                                        className="group flex items-center gap-1.5 font-mono text-theme-subtle transition-colors hover:text-theme"
                                                    >
                                                        {
                                                            flash
                                                                .payment_success
                                                                .tran_id
                                                        }
                                                        {tranIdCopied ? (
                                                            <Check className="h-3 w-3 text-emerald-500" />
                                                        ) : (
                                                            <Copy className="h-3 w-3 opacity-50 transition-opacity group-hover:opacity-100" />
                                                        )}
                                                    </button>
                                                </div>
                                            </div>
                                        </ModalBody>

                                        <ModalFooter>
                                            <Button
                                                className="neo-btn-primary flex-1"
                                                onClick={dismissPaymentModal}
                                            >
                                                Done
                                            </Button>
                                            {paidOrder?.invoice_number && (
                                                <a
                                                    href={ordersRoutes.invoice.url(
                                                        {
                                                            transaction:
                                                                paidOrder.id,
                                                        },
                                                    )}
                                                    download={`Invoice-${paidOrder.invoice_number}.pdf`}
                                                    className="neo-btn-ghost flex flex-1 items-center justify-center gap-2 rounded-xl text-sm font-semibold text-theme"
                                                >
                                                    <Download className="h-4 w-4" />
                                                    Download Invoice
                                                </a>
                                            )}
                                        </ModalFooter>
                                    </Modal>
                                );
                            })()}

                        <Tabs defaultValue={initialTab} className="w-full">
                            <div className="relative mb-8">
                                <div className="pt-4">
                                    <TabsList className="flex h-auto! w-full flex-wrap gap-2 bg-transparent p-1">
                                        {/* L3 — Tab triggers: 3D buttons atop the bar */}
                                        {(
                                            [
                                                {
                                                    value: 'overview',
                                                    icon: User,
                                                    label: 'Overview',
                                                },
                                                {
                                                    value: 'orders',
                                                    icon: Receipt,
                                                    label: 'Orders',
                                                },
                                                {
                                                    value: 'settings',
                                                    icon: Settings,
                                                    label: 'Account Settings',
                                                },
                                                {
                                                    value: 'security',
                                                    icon: Shield,
                                                    label: 'Security',
                                                },
                                                {
                                                    value: 'preferences',
                                                    icon: Bell,
                                                    label: 'Preferences',
                                                },
                                            ] as const
                                        )
                                            .filter(
                                                ({ value }) =>
                                                    !(
                                                        isSocialAccount &&
                                                        value === 'security'
                                                    ),
                                            )
                                            .map(
                                                ({
                                                    value,
                                                    icon: Icon,
                                                    label,
                                                }) => (
                                                    <TabsTrigger
                                                        key={value}
                                                        value={value}
                                                        className="profile-tab group neo-btn-ghost relative flex h-auto! shrink-0 items-center justify-center gap-2 overflow-hidden rounded-2xl px-4 py-2.5 text-xs font-semibold text-zinc-600 transition-all duration-300 after:!hidden hover:-translate-y-0.5 hover:text-zinc-900 active:scale-95 data-[state=active]:border-transparent data-[state=active]:bg-cyan-600 data-[state=active]:text-white data-[state=active]:hover:translate-y-0 sm:px-6 sm:py-3.5 sm:text-sm dark:text-zinc-400 dark:hover:text-white"
                                                    >
                                                        <Icon className="h-4 w-4 shrink-0" />
                                                        <span>
                                                            {value ===
                                                            'settings' ? (
                                                                <>
                                                                    <span className="sm:hidden">
                                                                        Settings
                                                                    </span>
                                                                    <span className="hidden sm:inline">
                                                                        {label}
                                                                    </span>
                                                                </>
                                                            ) : (
                                                                label
                                                            )}
                                                        </span>
                                                    </TabsTrigger>
                                                ),
                                            )}
                                    </TabsList>
                                </div>
                            </div>

                            {/* Overview Tab */}
                            <TabsContent
                                value="overview"
                                className="space-y-8 outline-none sm:space-y-10"
                            >
                                {/* L1 — Profile Overview Card */}
                                <motion.div
                                    variants={fadeUp}
                                    className="neo-panel flex flex-col items-start gap-3 p-4 sm:flex-row sm:items-center sm:gap-6 sm:p-8"
                                >
                                    {/* L2 — Avatar: elevated atop the card */}
                                    <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-b from-cyan-400/20 to-cyan-600/20 text-cyan-500 shadow-[0_4px_12px_rgba(6,182,212,0.18),inset_0_0_0_1px_rgba(6,182,212,0.25),inset_0_1px_2px_rgba(255,255,255,0.5)] sm:h-20 sm:w-20 sm:rounded-3xl dark:shadow-[0_4px_12px_rgba(6,182,212,0.12),inset_0_0_0_1px_rgba(6,182,212,0.3),inset_0_1px_1px_rgba(255,255,255,0.18)]">
                                        <User className="drop-icon-sm h-7 w-7 sm:h-10 sm:w-10" />
                                    </div>

                                    <div className="w-full flex-1">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <h1 className="text-xl font-black text-theme sm:text-2xl">
                                                {auth.user?.name}
                                            </h1>
                                            <BadgeCheck className="h-5 w-5 text-cyan-500" />
                                        </div>
                                        <div className="mt-1 flex items-center gap-2 text-sm break-all text-theme-muted">
                                            <Mail className="h-4 w-4 shrink-0" />
                                            {auth.user?.email}
                                        </div>
                                        <div className="mt-2 flex flex-row flex-wrap gap-2 sm:mt-4 sm:gap-3">
                                            <span className="w-fit rounded-full border border-cyan-500/20 bg-cyan-500/10 px-3 py-1 text-[9px] font-bold tracking-widest text-cyan-500 uppercase sm:text-[10px]">
                                                Verified Client
                                            </span>
                                            <span className="w-fit rounded-full border border-white/5 bg-white/5 px-3 py-1 text-[9px] font-bold tracking-widest text-theme-muted uppercase sm:text-[10px]">
                                                Member since{' '}
                                                {new Date(
                                                    auth.user
                                                        ?.created_at as string,
                                                ).getFullYear()}
                                            </span>
                                        </div>
                                    </div>

                                    <div className="flex flex-row gap-4 sm:flex-col sm:items-end">
                                        <div className="text-center">
                                            <div className="text-2xl font-black text-theme">
                                                {tasks?.total ?? 0}
                                            </div>
                                            <div className="text-xs font-bold text-theme-muted">
                                                Orders
                                            </div>
                                        </div>
                                    </div>
                                </motion.div>

                                {/* Workflow Tasks Section */}
                                <div className="space-y-6">
                                    <motion.div
                                        variants={fadeUp}
                                        className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"
                                    >
                                        <div className="flex items-center gap-3">
                                            {/* L2 — Section icon: elevated */}
                                            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-b from-violet-400/15 to-violet-600/15 text-violet-500 shadow-[0_2px_8px_rgba(139,92,246,0.15),inset_0_0_0_1px_rgba(139,92,246,0.2),inset_0_1px_1px_rgba(255,255,255,0.4)] dark:shadow-[0_2px_8px_rgba(139,92,246,0.1),inset_0_0_0_1px_rgba(139,92,246,0.25),inset_0_1px_1px_rgba(255,255,255,0.12)]">
                                                <Briefcase className="drop-icon-sm h-5 w-5" />
                                            </div>
                                            <div>
                                                <h2 className="text-xl font-bold text-theme">
                                                    My Workflow
                                                </h2>
                                                <p className="text-xs text-theme-muted">
                                                    {tasks?.total ?? 0} task
                                                    {(tasks?.total ?? 0) !== 1
                                                        ? 's'
                                                        : ''}
                                                </p>
                                            </div>
                                        </div>

                                        {/* L2 — Order More: 3D pill button */}
                                        <Link
                                            href="/old-web/hire-us"
                                            className="neo-btn-ghost flex w-fit items-center gap-2 rounded-full px-4 py-2 text-xs font-bold text-zinc-600 transition-all hover:scale-105 dark:text-zinc-300"
                                        >
                                            <ShoppingBag className="h-3.5 w-3.5" />
                                            Order More
                                            <ArrowRight className="h-3.5 w-3.5" />
                                        </Link>
                                    </motion.div>

                                    {(tasks?.total ?? 0) === 0 ? (
                                        <motion.div
                                            variants={fadeUp}
                                            className="neo-panel flex flex-col items-center gap-3 rounded-3xl p-10 text-center"
                                        >
                                            <Briefcase className="h-10 w-10 text-theme-subtle" />
                                            <p className="text-sm text-theme-muted">
                                                No workflow tasks yet. Once you
                                                place an order, it will appear
                                                here.
                                            </p>
                                        </motion.div>
                                    ) : (
                                        <>
                                            <motion.div
                                                variants={stagger}
                                                initial="hidden"
                                                animate="visible"
                                                className="space-y-3"
                                            >
                                                {(tasks?.data ?? []).map(
                                                    (task) => (
                                                        <WorkflowTaskCard
                                                            key={task.id}
                                                            task={task}
                                                        />
                                                    ),
                                                )}
                                            </motion.div>
                                            <Pagination
                                                page={tasks?.current_page ?? 1}
                                                totalPages={
                                                    tasks?.last_page ?? 1
                                                }
                                                onPageChange={navigateTasks}
                                            />
                                        </>
                                    )}
                                </div>
                            </TabsContent>

                            {/* Orders Tab */}
                            <TabsContent
                                value="orders"
                                className="space-y-8 outline-none sm:space-y-10"
                            >
                                {pendingOrders.length > 0 && (
                                    <div className="space-y-6">
                                        <motion.div
                                            variants={fadeUp}
                                            className="flex items-center gap-3"
                                        >
                                            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-b from-amber-400/15 to-amber-600/15 text-amber-500 shadow-[0_2px_8px_rgba(245,158,11,0.15),inset_0_0_0_1px_rgba(245,158,11,0.2),inset_0_1px_1px_rgba(255,255,255,0.4)] dark:shadow-[0_2px_8px_rgba(245,158,11,0.1),inset_0_0_0_1px_rgba(245,158,11,0.25),inset_0_1px_1px_rgba(255,255,255,0.12)]">
                                                <Clock className="drop-icon-sm h-5 w-5" />
                                            </div>
                                            <div>
                                                <h2 className="text-xl font-bold text-theme">
                                                    Pending Orders
                                                </h2>
                                                <p className="text-xs text-theme-muted">
                                                    {pendingOrders.length} order
                                                    {pendingOrders.length !== 1
                                                        ? 's'
                                                        : ''}{' '}
                                                    awaiting payment
                                                </p>
                                            </div>
                                        </motion.div>

                                        <motion.div
                                            variants={stagger}
                                            initial="hidden"
                                            animate="visible"
                                            className="space-y-3"
                                        >
                                            {paginatedPendingOrders.map(
                                                (order) => (
                                                    <PendingOrderCard
                                                        key={order.id}
                                                        order={order}
                                                    />
                                                ),
                                            )}
                                        </motion.div>
                                        <Pagination
                                            page={currentPendingOrderPage}
                                            totalPages={pendingOrderTotalPages}
                                            onPageChange={setPendingOrderPage}
                                        />
                                    </div>
                                )}

                                <div className="space-y-6">
                                    <motion.div
                                        variants={fadeUp}
                                        className="flex items-center gap-3"
                                    >
                                        <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-b from-cyan-400/15 to-cyan-600/15 text-cyan-500 shadow-[0_2px_8px_rgba(6,182,212,0.15),inset_0_0_0_1px_rgba(6,182,212,0.2),inset_0_1px_1px_rgba(255,255,255,0.4)] dark:shadow-[0_2px_8px_rgba(6,182,212,0.1),inset_0_0_0_1px_rgba(6,182,212,0.25),inset_0_1px_1px_rgba(255,255,255,0.12)]">
                                            <Receipt className="drop-icon-sm h-5 w-5" />
                                        </div>
                                        <div>
                                            <h2 className="text-xl font-bold text-theme">
                                                My Orders
                                            </h2>
                                            <p className="text-xs text-theme-muted">
                                                {orders?.total ?? 0} order
                                                {(orders?.total ?? 0) !== 1
                                                    ? 's'
                                                    : ''}{' '}
                                                in progress
                                            </p>
                                        </div>
                                    </motion.div>

                                    {(orders?.total ?? 0) === 0 ? (
                                        <motion.div
                                            variants={fadeUp}
                                            className="neo-panel flex flex-col items-center gap-3 rounded-3xl p-10 text-center"
                                        >
                                            <Receipt className="h-10 w-10 text-theme-subtle" />
                                            <p className="text-sm text-theme-muted">
                                                No orders are currently being
                                                processed.
                                            </p>
                                        </motion.div>
                                    ) : (
                                        <>
                                            <motion.div
                                                variants={stagger}
                                                initial="hidden"
                                                animate="visible"
                                                className="space-y-3"
                                            >
                                                {(orders?.data ?? []).map(
                                                    (order) => (
                                                        <OrderCard
                                                            key={order.id}
                                                            order={order}
                                                        />
                                                    ),
                                                )}
                                            </motion.div>
                                            <Pagination
                                                page={orders?.current_page ?? 1}
                                                totalPages={
                                                    orders?.last_page ?? 1
                                                }
                                                onPageChange={navigateOrders}
                                            />
                                        </>
                                    )}
                                </div>
                            </TabsContent>

                            {/* Settings Tab */}
                            <TabsContent
                                value="settings"
                                className="outline-none"
                            >
                                <motion.form
                                    variants={fadeUp}
                                    onSubmit={(e) => {
                                        e.preventDefault();
                                        put(profileUpdate.url());
                                    }}
                                    className="neo-panel space-y-8 p-6 sm:p-8"
                                >
                                    <div>
                                        <h2 className="text-lg font-bold text-theme sm:text-xl">
                                            Account Settings
                                        </h2>
                                        <p className="text-sm text-theme-muted">
                                            Update your personal information and
                                            profile picture.
                                        </p>
                                    </div>

                                    {wasSuccessful && (
                                        <div className="flex items-center gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm font-semibold text-emerald-500">
                                            <CheckCircle className="h-4 w-4 shrink-0" />
                                            Profile updated successfully.
                                        </div>
                                    )}

                                    <div className="grid gap-6 sm:grid-cols-2">
                                        <div className="space-y-3">
                                            <Label
                                                htmlFor="name"
                                                className="text-theme"
                                            >
                                                Full Name
                                            </Label>
                                            <Input
                                                id="name"
                                                value={data.name}
                                                onChange={(e) =>
                                                    setData(
                                                        'name',
                                                        e.target.value,
                                                    )
                                                }
                                                className="neo-field rounded-xl"
                                            />
                                        </div>
                                        <div className="space-y-3">
                                            <Label
                                                htmlFor="email"
                                                className="text-theme"
                                            >
                                                Email Address
                                            </Label>
                                            <Input
                                                id="email"
                                                type="email"
                                                value={auth.user?.email}
                                                disabled
                                                className="neo-field rounded-xl opacity-60"
                                            />
                                        </div>
                                        <div className="space-y-3">
                                            <Label
                                                htmlFor="phone_number"
                                                className="flex items-center gap-1.5 text-theme"
                                            >
                                                <Phone className="h-3.5 w-3.5 text-cyan-500" />
                                                Phone Number
                                            </Label>
                                            <Input
                                                id="phone_number"
                                                type="tel"
                                                placeholder="+880 1XXXXXXXXX"
                                                value={data.phone_number}
                                                onChange={(e) =>
                                                    setData(
                                                        'phone_number',
                                                        e.target.value,
                                                    )
                                                }
                                                className="neo-field rounded-xl"
                                            />
                                        </div>
                                        <div className="space-y-3">
                                            <Label
                                                htmlFor="country"
                                                className="flex items-center gap-1.5 text-theme"
                                            >
                                                <MapPin className="h-3.5 w-3.5 text-cyan-500" />
                                                Country
                                            </Label>
                                            <Input
                                                id="country"
                                                placeholder="Bangladesh"
                                                value={data.country}
                                                onChange={(e) =>
                                                    setData(
                                                        'country',
                                                        e.target.value,
                                                    )
                                                }
                                                className="neo-field rounded-xl"
                                            />
                                        </div>
                                        <div className="space-y-3 sm:col-span-2">
                                            <Label
                                                htmlFor="address"
                                                className="flex items-center gap-1.5 text-theme"
                                            >
                                                <MapPin className="h-3.5 w-3.5 text-cyan-500" />
                                                Address
                                            </Label>
                                            <Input
                                                id="address"
                                                placeholder="93 B, New Eskaton Road, Dhaka"
                                                value={data.address}
                                                onChange={(e) =>
                                                    setData(
                                                        'address',
                                                        e.target.value,
                                                    )
                                                }
                                                className="neo-field rounded-xl"
                                            />
                                        </div>
                                    </div>

                                    <p className="rounded-2xl border border-cyan-500/20 bg-cyan-500/5 px-4 py-3 text-xs text-theme-muted">
                                        Phone, address and country are required
                                        for payment processing via SSLCommerz.
                                    </p>

                                    <div className="flex justify-end border-t border-slate-200 pt-4 dark:border-zinc-700">
                                        <Button
                                            type="submit"
                                            disabled={processing}
                                            className="neo-btn-primary min-w-[140px] rounded-xl transition-all hover:scale-[1.02]"
                                        >
                                            {processing ? (
                                                <Loader2 className="h-4 w-4 animate-spin" />
                                            ) : (
                                                'Save Changes'
                                            )}
                                        </Button>
                                    </div>
                                </motion.form>
                                {company && <CompanyCard company={company} />}
                            </TabsContent>

                            {/* Security Tab — not rendered for social-login accounts, which have no known password to change */}
                            {!isSocialAccount && (
                                <TabsContent
                                    value="security"
                                    className="outline-none"
                                >
                                    <motion.div
                                        variants={stagger}
                                        className="space-y-8"
                                    >
                                        {/* L1 — Change Password card */}
                                        <motion.form
                                            variants={fadeUp}
                                            onSubmit={(e) => {
                                                e.preventDefault();
                                                pwPut(updatePassword.url(), {
                                                    preserveScroll: true,
                                                    onSuccess: () => pwReset(),
                                                });
                                            }}
                                            className="neo-panel space-y-8 p-6 sm:p-8"
                                        >
                                            <div>
                                                <h2 className="text-lg font-bold text-theme sm:text-xl">
                                                    Change Password
                                                </h2>
                                                <p className="text-sm text-theme-muted">
                                                    Ensure your account is using
                                                    a long, random password to
                                                    stay secure.
                                                </p>
                                            </div>

                                            {pwWasSuccessful && (
                                                <div className="flex items-center gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm font-semibold text-emerald-500">
                                                    <CheckCircle className="h-4 w-4 shrink-0" />
                                                    Password updated
                                                    successfully.
                                                </div>
                                            )}

                                            <div className="max-w-md space-y-6">
                                                <div className="space-y-3">
                                                    <Label
                                                        htmlFor="current_password"
                                                        className="text-theme"
                                                    >
                                                        Current Password
                                                    </Label>
                                                    <Input
                                                        id="current_password"
                                                        type="password"
                                                        value={
                                                            pwData.current_password
                                                        }
                                                        onChange={(e) =>
                                                            setPwData(
                                                                'current_password',
                                                                e.target.value,
                                                            )
                                                        }
                                                        className="neo-field rounded-xl"
                                                    />
                                                    {pwErrors.current_password && (
                                                        <p className="text-xs text-red-500">
                                                            {
                                                                pwErrors.current_password
                                                            }
                                                        </p>
                                                    )}
                                                </div>
                                                <div className="space-y-3">
                                                    <Label
                                                        htmlFor="new_password"
                                                        className="text-theme"
                                                    >
                                                        New Password
                                                    </Label>
                                                    <Input
                                                        id="new_password"
                                                        type="password"
                                                        value={pwData.password}
                                                        onChange={(e) =>
                                                            setPwData(
                                                                'password',
                                                                e.target.value,
                                                            )
                                                        }
                                                        className="neo-field rounded-xl"
                                                    />
                                                    {pwErrors.password && (
                                                        <p className="text-xs text-red-500">
                                                            {pwErrors.password}
                                                        </p>
                                                    )}
                                                </div>
                                                <div className="space-y-3">
                                                    <Label
                                                        htmlFor="confirm_password"
                                                        className="text-theme"
                                                    >
                                                        Confirm New Password
                                                    </Label>
                                                    <Input
                                                        id="confirm_password"
                                                        type="password"
                                                        value={
                                                            pwData.password_confirmation
                                                        }
                                                        onChange={(e) =>
                                                            setPwData(
                                                                'password_confirmation',
                                                                e.target.value,
                                                            )
                                                        }
                                                        className="neo-field rounded-xl"
                                                    />
                                                    {pwErrors.password_confirmation && (
                                                        <p className="text-xs text-red-500">
                                                            {
                                                                pwErrors.password_confirmation
                                                            }
                                                        </p>
                                                    )}
                                                </div>
                                            </div>

                                            <div className="flex justify-start border-t border-slate-200 pt-4 dark:border-zinc-700">
                                                <Button
                                                    type="submit"
                                                    disabled={pwProcessing}
                                                    className="neo-btn-primary min-w-[160px] rounded-xl transition-all hover:scale-[1.02]"
                                                >
                                                    {pwProcessing ? (
                                                        <span className="flex items-center gap-2">
                                                            <Loader2 className="h-4 w-4 animate-spin" />
                                                            Updating…
                                                        </span>
                                                    ) : (
                                                        'Update Password'
                                                    )}
                                                </Button>
                                            </div>
                                        </motion.form>
                                    </motion.div>
                                </TabsContent>
                            )}

                            {/* Preferences Tab */}
                            <TabsContent
                                value="preferences"
                                className="outline-none"
                            >
                                <motion.div
                                    variants={stagger}
                                    className="space-y-8"
                                >
                                    {/* L1 — Notifications card */}
                                    <motion.div
                                        variants={fadeUp}
                                        className="neo-panel space-y-6 p-6 sm:p-8"
                                    >
                                        <div>
                                            <h2 className="text-lg font-bold text-theme sm:text-xl">
                                                Notifications
                                            </h2>
                                            <p className="text-sm text-theme-muted">
                                                Manage how you receive
                                                communications from Opticore.
                                            </p>
                                        </div>

                                        <div className="space-y-4">
                                            {/* L2 — Notification rows: inner cards */}
                                            <div className="neo-row flex flex-nowrap items-center justify-between gap-4 p-4">
                                                <div>
                                                    <div className="text-sm font-bold text-theme">
                                                        Order Updates
                                                    </div>
                                                    <div className="mt-0.5 text-xs text-theme-muted">
                                                        Receive emails when your
                                                        order status changes.
                                                    </div>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        const next =
                                                            !orderUpdates;
                                                        setOrderUpdates(next);
                                                        router.patch(
                                                            updatePreferences.url(),
                                                            {
                                                                notify_order_updates:
                                                                    next,
                                                            },
                                                            {
                                                                preserveScroll: true,
                                                            },
                                                        );
                                                    }}
                                                    role="switch"
                                                    aria-checked={orderUpdates}
                                                    aria-label="Order Updates"
                                                    className={`shrink-0 p-1.5 transition-colors ${orderUpdates ? 'drop-icon-emerald text-emerald-500' : 'text-theme-muted'}`}
                                                >
                                                    {orderUpdates ? (
                                                        <ToggleRight className="h-8 w-8" />
                                                    ) : (
                                                        <ToggleLeft className="h-8 w-8" />
                                                    )}
                                                </button>
                                            </div>

                                            <div className="neo-row flex flex-nowrap items-center justify-between gap-4 p-4">
                                                <div>
                                                    <div className="text-sm font-bold text-theme">
                                                        One daily summary
                                                    </div>
                                                    <div className="mt-0.5 text-xs text-theme-muted">
                                                        Get one email a day with
                                                        all updates, not one for
                                                        each.
                                                    </div>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        const next = !digest;
                                                        setDigest(next);
                                                        router.patch(
                                                            updatePreferences.url(),
                                                            {
                                                                email_digest:
                                                                    next,
                                                            },
                                                            {
                                                                preserveScroll: true,
                                                            },
                                                        );
                                                    }}
                                                    role="switch"
                                                    aria-checked={digest}
                                                    aria-label="One daily summary"
                                                    className={`shrink-0 p-1.5 transition-colors ${digest ? 'drop-icon-emerald text-emerald-500' : 'text-theme-muted'}`}
                                                >
                                                    {digest ? (
                                                        <ToggleRight className="h-8 w-8" />
                                                    ) : (
                                                        <ToggleLeft className="h-8 w-8" />
                                                    )}
                                                </button>
                                            </div>

                                            <div className="neo-row flex flex-nowrap items-center justify-between gap-4 p-4">
                                                <div>
                                                    <div className="text-sm font-bold text-theme">
                                                        Promotional Emails
                                                    </div>
                                                    <div className="mt-0.5 text-xs text-theme-muted">
                                                        Receive offers, updates,
                                                        and marketing emails.
                                                    </div>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        const next =
                                                            !promoEmails;
                                                        setPromoEmails(next);
                                                        router.patch(
                                                            updatePreferences.url(),
                                                            {
                                                                notify_promotional_emails:
                                                                    next,
                                                            },
                                                            {
                                                                preserveScroll: true,
                                                            },
                                                        );
                                                    }}
                                                    role="switch"
                                                    aria-checked={promoEmails}
                                                    aria-label="Promotional Emails"
                                                    className={`shrink-0 p-1.5 transition-colors ${promoEmails ? 'drop-icon-emerald text-emerald-500' : 'text-theme-muted'}`}
                                                >
                                                    {promoEmails ? (
                                                        <ToggleRight className="h-8 w-8" />
                                                    ) : (
                                                        <ToggleLeft className="h-8 w-8" />
                                                    )}
                                                </button>
                                            </div>

                                            <div className="neo-row flex flex-nowrap items-center justify-between gap-4 p-4">
                                                <div>
                                                    <div className="text-sm font-bold text-theme">
                                                        Security Alerts
                                                    </div>
                                                    <div className="mt-0.5 text-xs text-theme-muted">
                                                        Receive notifications
                                                        for logins and password
                                                        changes.
                                                    </div>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        const next =
                                                            !securityAlerts;
                                                        setSecurityAlerts(next);
                                                        router.patch(
                                                            updatePreferences.url(),
                                                            {
                                                                notify_security_alerts:
                                                                    next,
                                                            },
                                                            {
                                                                preserveScroll: true,
                                                            },
                                                        );
                                                    }}
                                                    role="switch"
                                                    aria-checked={
                                                        securityAlerts
                                                    }
                                                    aria-label="Security Alerts"
                                                    className={`shrink-0 p-1.5 transition-colors ${securityAlerts ? 'drop-icon-emerald text-emerald-500' : 'text-theme-muted'}`}
                                                >
                                                    {securityAlerts ? (
                                                        <ToggleRight className="h-8 w-8" />
                                                    ) : (
                                                        <ToggleLeft className="h-8 w-8" />
                                                    )}
                                                </button>
                                            </div>
                                        </div>
                                    </motion.div>

                                    {/* Danger Zone */}
                                    {canSelfDelete && (
                                        <motion.div
                                            variants={fadeUp}
                                            className="relative overflow-hidden rounded-[2rem] border border-red-500/20 bg-gradient-to-b from-red-500/5 to-red-500/10 p-6 shadow-[0_8px_32px_rgba(239,68,68,0.06),inset_0_0_0_1px_rgba(239,68,68,0.1),inset_0_1px_0_rgba(255,255,255,0.6)] sm:p-8 dark:shadow-[0_8px_32px_rgba(239,68,68,0.04),inset_0_0_0_1px_rgba(239,68,68,0.15),inset_0_1px_0_rgba(255,255,255,0.05)]"
                                        >
                                            <div className="absolute top-0 right-0 p-8 opacity-10">
                                                <Trash2 className="h-32 w-32 text-red-500" />
                                            </div>
                                            <div className="relative z-10">
                                                <h2 className="text-xl font-bold text-red-500">
                                                    Danger Zone
                                                </h2>
                                                <p className="mt-2 mb-6 max-w-xl text-sm text-red-500/70">
                                                    Deactivate your account and
                                                    disable login access. Your
                                                    orders and data remain
                                                    intact. You can sign up
                                                    again with the same email to
                                                    restore access.
                                                </p>
                                                <Button
                                                    type="button"
                                                    variant="destructive"
                                                    onClick={() =>
                                                        setDeleteModalOpen(true)
                                                    }
                                                    className="rounded-xl border border-red-500/30 bg-gradient-to-b from-red-500/8 to-red-500/15 text-red-500 shadow-[0_2px_8px_rgba(239,68,68,0.1),inset_0_0_0_1px_rgba(239,68,68,0.2),inset_0_1px_1px_rgba(255,255,255,0.3)] transition-all hover:scale-[1.02] hover:border-red-500 hover:from-red-500 hover:to-red-600 hover:text-white hover:shadow-[0_6px_16px_rgba(239,68,68,0.4),inset_0_0_0_1px_rgba(239,68,68,0.5),inset_0_1px_2px_rgba(255,255,255,0.25)]"
                                                >
                                                    <Trash2 className="mr-2 h-4 w-4" />{' '}
                                                    Delete Account
                                                </Button>
                                            </div>
                                        </motion.div>
                                    )}

                                    <div className="neo-row flex flex-col gap-3 p-4 text-sm sm:flex-row sm:items-center sm:justify-between">
                                        <div>
                                            <div className="font-bold text-theme">
                                                Remove my personal data
                                            </div>
                                            <div className="mt-0.5 text-xs text-theme-muted">
                                                {deletionStatus === 'pending'
                                                    ? 'We have your request and will answer soon.'
                                                    : 'Ask us to remove your personal details. Orders and invoices are kept, as the law needs, without your name.'}
                                            </div>
                                        </div>
                                        {deletionStatus !== 'pending' && (
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setRemovalOpen(true)
                                                }
                                                className="rounded-xl border border-theme px-4 py-2 text-xs font-bold"
                                            >
                                                Ask for removal
                                            </button>
                                        )}
                                    </div>

                                    <Modal
                                        open={removalOpen}
                                        title="Remove my data"
                                        onClose={() => setRemovalOpen(false)}
                                    >
                                        <p className="text-sm text-theme">
                                            Ask us to remove your personal data?
                                            Orders and invoices are kept, as the
                                            law needs, without your name.
                                        </p>
                                        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                                            <Button
                                                type="button"
                                                variant="outline"
                                                className="rounded-xl"
                                                onClick={() =>
                                                    setRemovalOpen(false)
                                                }
                                            >
                                                Cancel
                                            </Button>
                                            <Button
                                                type="button"
                                                className="rounded-xl"
                                                onClick={() => {
                                                    setRemovalOpen(false);
                                                    router.post(
                                                        '/profile/data-deletion',
                                                        {},
                                                        {
                                                            preserveScroll: true,
                                                        },
                                                    );
                                                }}
                                            >
                                                Ask for removal
                                            </Button>
                                        </div>
                                    </Modal>

                                    {/* Delete account confirmation modal */}
                                    <Modal
                                        open={deleteModalOpen}
                                        title="Delete Account"
                                        onClose={() => {
                                            if (!deleteProcessing) {
                                                setDeleteModalOpen(false);
                                                deleteReset();
                                            }
                                        }}
                                    >
                                        <form
                                            onSubmit={(e) => {
                                                e.preventDefault();
                                                deleteSubmit(
                                                    deleteAccount.url(),
                                                    {
                                                        onSuccess: () => {
                                                            setDeleteModalOpen(
                                                                false,
                                                            );
                                                            deleteReset();
                                                        },
                                                    },
                                                );
                                            }}
                                            className="space-y-6"
                                        >
                                            {/* Warning notice */}
                                            <div className="flex items-start gap-3 rounded-2xl border border-red-500/20 bg-red-500/5 p-4">
                                                <Trash2 className="mt-0.5 h-5 w-5 shrink-0 text-red-500" />
                                                <p className="text-sm leading-relaxed text-red-500/80">
                                                    {isSocialAccount
                                                        ? 'Your account will be deactivated and you will be signed out immediately. All your orders and data remain intact. You can sign in again with Google or Facebook to restore full access.'
                                                        : 'Your account will be deactivated and you will be signed out immediately. All your orders and data remain intact. You can sign up again with the same email and password to restore full access.'}
                                                </p>
                                            </div>

                                            {/* Password confirmation — only for non-social accounts */}
                                            {!isSocialAccount && (
                                                <div className="space-y-3">
                                                    <Label
                                                        htmlFor="delete_password"
                                                        className="text-theme"
                                                    >
                                                        Confirm your password to
                                                        continue
                                                    </Label>
                                                    <Input
                                                        id="delete_password"
                                                        type="password"
                                                        autoComplete="current-password"
                                                        placeholder="Enter your current password"
                                                        value={
                                                            deleteData.password
                                                        }
                                                        onChange={(e) =>
                                                            setDeleteData(
                                                                'password',
                                                                e.target.value,
                                                            )
                                                        }
                                                        className="neo-field rounded-xl"
                                                    />
                                                    {deleteErrors.password && (
                                                        <p className="text-xs text-red-500">
                                                            {
                                                                deleteErrors.password
                                                            }
                                                        </p>
                                                    )}
                                                </div>
                                            )}

                                            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    disabled={deleteProcessing}
                                                    onClick={() => {
                                                        setDeleteModalOpen(
                                                            false,
                                                        );
                                                        deleteReset();
                                                    }}
                                                    className="rounded-xl"
                                                >
                                                    Cancel
                                                </Button>
                                                <Button
                                                    type="submit"
                                                    disabled={
                                                        deleteProcessing ||
                                                        (!isSocialAccount &&
                                                            !deleteData.password)
                                                    }
                                                    className="rounded-xl border border-red-500/30 bg-gradient-to-b from-red-500 to-red-600 text-white shadow-[0_4px_12px_rgba(239,68,68,0.3)] transition-all hover:scale-[1.02] hover:shadow-[0_6px_16px_rgba(239,68,68,0.4)] disabled:pointer-events-none disabled:opacity-50"
                                                >
                                                    {deleteProcessing ? (
                                                        <span className="flex items-center gap-2">
                                                            <Loader2 className="h-4 w-4 animate-spin" />
                                                            Deleting…
                                                        </span>
                                                    ) : (
                                                        <span className="flex items-center gap-2">
                                                            <Trash2 className="h-4 w-4" />
                                                            Yes, Delete My
                                                            Account
                                                        </span>
                                                    )}
                                                </Button>
                                            </div>
                                        </form>
                                    </Modal>
                                </motion.div>
                            </TabsContent>
                            <div className="mb-24 sm:mb-0" />
                        </Tabs>
                    </motion.div>
                </div>
            </div>
        </>
    );
}

Profile.layout = clientLayout;
