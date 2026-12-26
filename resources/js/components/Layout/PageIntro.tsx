import type { LucideIcon } from 'lucide-react';
import { usePage } from '@inertiajs/react';
import {
    Activity,
    ArrowLeftRight,
    BookOpen,
    Bot,
    Briefcase,
    Building2,
    Clock,
    Contact,
    FileText,
    FileUser,
    Film,
    FolderKanban,
    FolderTree,
    Gauge,
    Globe,
    HardDrive,
    HelpCircle,
    Image,
    Inbox,
    Layers,
    LayoutDashboard,
    ListChecks,
    Mail,
    Megaphone,
    MessageSquare,
    Receipt,
    ScrollText,
    Send,
    Settings,
    ShieldCheck,
    ShoppingCart,
    Siren,
    Star,
    Trophy,
    UserCheck,
    Users,
    UtensilsCrossed,
    Wallet,
    Workflow,
} from 'lucide-react';

/** One icon and one plain sentence for each main CMS screen, shown above the page's own title. */
const INTRO: Record<string, { icon: LucideIcon; text: string }> = {
    '/admin/dashboard': {
        icon: LayoutDashboard,
        text: "Today's orders, payments and workload at a glance.",
    },
    '/admin/agency-overview': {
        icon: Gauge,
        text: 'The numbers that need a decision: late work, unpaid invoices and pending requests.',
    },
    '/admin/projects': {
        icon: FolderKanban,
        text: 'Every project with its status, team and deadlines.',
    },
    '/admin/attendance': {
        icon: Clock,
        text: 'Who is in, late or away today, and the office rules.',
    },
    '/admin/evaluations': {
        icon: Trophy,
        text: 'Monthly department marks and the year-end winners.',
    },
    '/admin/payroll': {
        icon: Wallet,
        text: 'Salaries, advances, allowances and monthly payslips.',
    },
    '/admin/employees': {
        icon: Contact,
        text: 'Staff records, departments, letters and documents.',
    },
    '/admin/announcements': {
        icon: Megaphone,
        text: 'Send a notice to everyone or to chosen people.',
    },
    '/admin/expenses': {
        icon: Receipt,
        text: 'Staff expenses, petty cash and vendor bills.',
    },
    '/admin/accounting': {
        icon: BookOpen,
        text: "Profit and loss, balance sheet, journal and the accountant's review.",
    },
    '/admin/invoices': {
        icon: Receipt,
        text: 'Invoices sent to clients and their payment status.',
    },
    '/admin/companies': {
        icon: Building2,
        text: 'Companies you work for and the people invited under them.',
    },
    '/admin/clients': {
        icon: UserCheck,
        text: 'Registered client accounts and their activity.',
    },
    '/admin/order-requests': {
        icon: Inbox,
        text: 'New requests waiting for a quotation.',
    },
    '/admin/ai-assistant': {
        icon: Bot,
        text: 'Controls for the AI helper in client chat.',
    },
    '/admin/automation': {
        icon: Workflow,
        text: 'Rules that send alerts on a schedule.',
    },
    '/admin/customer-conversations': {
        icon: MessageSquare,
        text: 'Live chats with clients.',
    },
    '/admin/chats': {
        icon: MessageSquare,
        text: 'Past support chats you can search.',
    },
    '/admin/contacts': {
        icon: Mail,
        text: 'Messages sent through the website contact form.',
    },
    '/admin/subscriptions': {
        icon: Send,
        text: 'Newsletter subscribers and email sending.',
    },
    '/admin/meal-management': {
        icon: UtensilsCrossed,
        text: 'Daily lunch choices and the monthly report.',
    },
    '/admin/job-listings': {
        icon: Briefcase,
        text: 'Open positions shown on the careers page.',
    },
    '/admin/job-applications': {
        icon: FileUser,
        text: 'Applicants and their résumés.',
    },
    '/admin/portfolios': {
        icon: Image,
        text: 'Work shown on the public website.',
    },
    '/admin/categories': {
        icon: FolderTree,
        text: 'Service categories and their marketing pages.',
    },
    '/admin/sub-categories': {
        icon: Layers,
        text: 'Portfolio sub-categories under each category.',
    },
    '/admin/services': {
        icon: ListChecks,
        text: 'Services you sell and their details.',
    },
    '/admin/blogs': {
        icon: FileText,
        text: 'Posts published on the website.',
    },
    '/admin/faqs': {
        icon: HelpCircle,
        text: 'Questions and answers shown on the website.',
    },
    '/admin/home-videos': {
        icon: Film,
        text: "The videos in the home page's reels and swarm.",
    },
    '/admin/brands': {
        icon: Briefcase,
        text: 'Client logos shown in the logo strip.',
    },
    '/admin/testimonials': {
        icon: Star,
        text: 'Reviews shown on the website.',
    },
    '/admin/client-reviews': {
        icon: Star,
        text: 'Client reviews, their order and visibility.',
    },
    '/admin/website-settings': {
        icon: Globe,
        text: 'Contact details, addresses and social links.',
    },
    '/admin/orders': {
        icon: ShoppingCart,
        text: 'Older website purchases and their payments.',
    },
    '/admin/transactions': {
        icon: ArrowLeftRight,
        text: 'Older website purchases and their payments.',
    },
    '/admin/tasks': {
        icon: Briefcase,
        text: 'Earlier task workflow for website orders.',
    },
    '/admin/users': {
        icon: Users,
        text: 'Staff accounts that can sign in to the CMS.',
    },
    '/admin/roles': {
        icon: ShieldCheck,
        text: 'Named bundles of permissions for staff.',
    },
    '/admin/configuration': {
        icon: Settings,
        text: 'Agency settings, email wording and terms.',
    },
    '/admin/emergency': {
        icon: Siren,
        text: 'Pause ordering, registration or staff sign-in in an emergency.',
    },
    '/admin/storage-cleanup': {
        icon: HardDrive,
        text: 'Find and remove unused files.',
    },
    '/admin/application-log': {
        icon: ScrollText,
        text: "The website's error and activity log.",
    },
    '/admin/leads': {
        icon: Activity,
        text: 'Incoming enquiries, their status and follow-ups.',
    },
};

export default function PageIntro() {
    const path = usePage().url.split('?')[0].replace(/\/+$/, '');
    const intro = INTRO[path];

    if (!intro) {
        return null;
    }

    const Icon = intro.icon;

    return (
        <div className="cms-intro mb-5 flex flex-nowrap items-center gap-3 rounded-2xl border border-white/60 px-3 py-2.5 sm:px-4">
            <span className="cms-intro-icon flex h-10 w-10 shrink-0 items-center justify-center rounded-xl">
                <Icon className="h-5 w-5" aria-hidden="true" />
            </span>
            <p className="min-w-0 text-sm text-zinc-600">{intro.text}</p>
        </div>
    );
}
