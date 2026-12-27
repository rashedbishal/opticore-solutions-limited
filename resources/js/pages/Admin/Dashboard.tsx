import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from '@inertiajs/react';
import {
    ArrowRight,
    CheckCircle2,
    Clock,
    FileText,
    FileUser,
    Image,
    Loader2,
    Radio,
    Wallet,
} from 'lucide-react';
import RealtimeTableListener from '@/components/Admin/RealtimeTableListener';
import SheetCard from '@/components/Admin/SheetCard';
import AdminLayout from '@/components/Layout/AdminLayout';
import useEchoReady from '@/hooks/useEchoReady';

interface DashboardProps {
    stats: {
        portfolios: number;
        blogs: number;
        job_applications: number;
        monthlyPaymentReceived: number;
        monthlyPaymentReceivedHref: string;
    };
    workflow: {
        pending: number;
        processing: number;
        deliveredThisMonth: number;
    };
}

const currentMonthLabel = new Date().toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
});

interface StatCard {
    name: string;
    count: number;
    format?: 'currency';
    icon: LucideIcon;
    href: string;
    color: string;
    bg: string;
    glow: string;
}

export default function Dashboard({ stats, workflow }: DashboardProps) {
    const echoReady = useEchoReady();

    const cards: StatCard[] = [
        {
            name: 'Portfolios',
            count: stats.portfolios,
            icon: Image,
            href: '/admin/portfolios',
            color: 'text-cyan-400',
            bg: 'bg-cyan-400/10',
            glow: 'hover:shadow-[0_0_30px_rgba(34,211,238,0.15)]',
        },
        {
            name: 'Blogs',
            count: stats.blogs,
            icon: FileText,
            href: '/admin/blogs',
            color: 'text-emerald-400',
            bg: 'bg-emerald-400/10',
            glow: 'hover:shadow-[0_0_30px_rgba(52,211,153,0.15)]',
        },
        {
            name: 'Job Applications',
            count: stats.job_applications,
            icon: FileUser,
            href: '/admin/job-applications',
            color: 'text-violet-400',
            bg: 'bg-violet-400/10',
            glow: 'hover:shadow-[0_0_30px_rgba(167,139,250,0.15)]',
        },
        {
            name: `Payment Received (${currentMonthLabel})`,
            count: stats.monthlyPaymentReceived,
            format: 'currency' as const,
            icon: Wallet,
            href: stats.monthlyPaymentReceivedHref,
            color: 'text-amber-400',
            bg: 'bg-amber-400/10',
            glow: 'hover:shadow-[0_0_30px_rgba(251,191,36,0.15)]',
        },
    ];

    const workflowCards = [
        {
            name: 'Pending',
            count: workflow.pending,
            subtitle: 'Awaiting Action',
            icon: Clock,
            spin: false,
            color: 'text-amber-400',
            subtitleColor: 'text-amber-400/50',
            bg: 'bg-amber-400/10',
            border: 'border-amber-500/15',
            hoverBorder: 'hover:border-amber-500/30',
            glow: 'hover:shadow-[0_0_30px_rgba(251,191,36,0.15)]',
            accent: 'via-amber-500/40',
            dot: 'bg-amber-400',
            dotShadow: '0 0 8px rgba(251,191,36,0.8)',
        },
        {
            name: 'Processing',
            count: workflow.processing,
            subtitle: 'In Progress',
            icon: Loader2,
            spin: true,
            color: 'text-cyan-400',
            subtitleColor: 'text-cyan-400/50',
            bg: 'bg-cyan-400/10',
            border: 'border-cyan-500/15',
            hoverBorder: 'hover:border-cyan-500/30',
            glow: 'hover:shadow-[0_0_30px_rgba(34,211,238,0.15)]',
            accent: 'via-cyan-500/40',
            dot: 'bg-cyan-400',
            dotShadow: '0 0 8px rgba(34,211,238,0.8)',
        },
        {
            name: 'Delivered This Month',
            count: workflow.deliveredThisMonth,
            subtitle: 'Tasks Completed',
            icon: CheckCircle2,
            spin: false,
            color: 'text-emerald-400',
            subtitleColor: 'text-emerald-400/50',
            bg: 'bg-emerald-400/10',
            border: 'border-emerald-500/15',
            hoverBorder: 'hover:border-emerald-500/30',
            glow: 'hover:shadow-[0_0_30px_rgba(52,211,153,0.15)]',
            accent: 'via-emerald-500/40',
            dot: 'bg-emerald-400',
            dotShadow: '0 0 8px rgba(52,211,153,0.8)',
        },
    ];

    return (
        <div className="space-y-8">
            {echoReady && (
                <>
                    <RealtimeTableListener
                        channel="admin.tasks"
                        event="TaskCreated"
                        only={['workflow']}
                    />
                    <RealtimeTableListener
                        channel="admin.tasks"
                        event="TaskUpdated"
                        only={['workflow']}
                    />
                </>
            )}

            <h1 className="text-2xl font-bold text-white">Dashboard</h1>

            {/* ── Client Workflow ── */}
            <div>
                <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-3">
                        <h2 className="text-sm font-semibold tracking-wide text-white">
                            Client Workflow
                        </h2>
                        <span className="flex items-center gap-1.5 font-mono text-[10px] tracking-widest text-emerald-400/60 uppercase">
                            <Radio className="h-3 w-3 animate-pulse" />
                            Live
                        </span>
                    </div>
                    <Link
                        href="/admin/tasks"
                        className="group/link flex items-center gap-1.5 font-mono text-xs tracking-wide text-cyan-400/60 transition-colors hover:text-cyan-300"
                    >
                        View Tasks
                        <ArrowRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover/link:translate-x-1" />
                    </Link>
                </div>

                <div
                    data-tiles
                    className="grid grid-cols-1 gap-6 sm:grid-cols-3"
                >
                    {workflowCards.map((card) => (
                        <SheetCard key={card.name} className="overflow-hidden">
                            <div className="mb-4 flex items-start justify-between">
                                <div
                                    className={`rounded-2xl border border-white/5 ${card.bg} p-3`}
                                >
                                    <card.icon
                                        className={`h-6 w-6 ${card.color} ${card.spin ? 'animate-spin' : ''}`}
                                    />
                                </div>
                                <span
                                    className={`h-2 w-2 animate-pulse rounded-full ${card.dot}`}
                                    style={{ boxShadow: card.dotShadow }}
                                />
                            </div>

                            <div className="flex-1">
                                <h3 className="text-sm font-medium tracking-wide text-zinc-400">
                                    {card.name}
                                </h3>
                                <p className="mt-1 text-5xl font-bold tracking-tight text-white">
                                    {card.count}
                                </p>
                                <p
                                    className={`mt-2 font-mono text-[10px] tracking-[0.15em] uppercase ${card.subtitleColor}`}
                                >
                                    {card.subtitle}
                                </p>
                            </div>
                        </SheetCard>
                    ))}
                </div>
            </div>

            {/* ── Stat cards ── */}
            <div
                data-tiles
                className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3"
            >
                {cards.map((card) => (
                    <SheetCard
                        key={card.name}
                        className="justify-between overflow-hidden"
                    >
                        <div className="mb-4 flex items-start justify-between">
                            <div
                                className={`rounded-2xl border border-white/5 p-3 ${card.bg}`}
                            >
                                <card.icon
                                    className={`h-6 w-6 ${card.color}`}
                                />
                            </div>
                        </div>

                        <div>
                            <h3 className="text-sm font-medium tracking-wide text-zinc-400">
                                {card.name}
                            </h3>
                            <p className="mt-1 text-lg font-bold tracking-tight whitespace-nowrap text-white sm:text-4xl">
                                {card.format === 'currency'
                                    ? `৳ ${card.count.toLocaleString()}`
                                    : card.count}
                            </p>
                        </div>

                        <div className="mt-6 flex items-center justify-between border-t border-violet-500/10 pt-5">
                            <Link
                                href={card.href}
                                className="flex items-center gap-1.5 font-mono text-xs tracking-wide text-cyan-400/60"
                            >
                                View Details
                                <ArrowRight className="h-4 w-4" />
                            </Link>
                        </div>
                    </SheetCard>
                ))}
            </div>
        </div>
    );
}

Dashboard.layout = (page: ReactNode) => (
    <AdminLayout title="Dashboard Overview">{page}</AdminLayout>
);
