import { Link, usePage } from '@inertiajs/react';
import { cn } from '@/lib/utils';

const TABS = [
    { label: 'Start an order', href: '/order-drafts', prefix: '/order-drafts' },
    {
        label: 'My requests',
        href: '/order-requests',
        prefix: '/order-requests',
    },
    { label: 'My quotations', href: '/quotations', prefix: '/quotations' },
    { label: 'My invoices', href: '/invoices', prefix: '/invoices' },
    { label: 'My projects', href: '/projects', prefix: '/projects' },
    { label: 'My meetings', href: '/meetings', prefix: '/meetings' },
    {
        label: 'Our portfolio',
        href: '/old-web/portfolio',
        prefix: '/old-web/portfolio',
    },
    {
        label: 'Who are we',
        href: '/old-web/about-us',
        prefix: '/old-web/about-us',
    },
];

/** Shared sub-navigation for the client's ordering pages. */
export default function OrderTabs() {
    const { url = '' } = usePage();

    return (
        <nav
            aria-label="Ordering"
            className="mb-8 flex flex-wrap gap-2 border-b border-theme pb-3"
        >
            {TABS.map((tab) => {
                const active =
                    url === tab.prefix || url.startsWith(`${tab.prefix}/`);

                return (
                    <Link
                        key={tab.href}
                        href={tab.href}
                        aria-current={active ? 'page' : undefined}
                        className={cn(
                            'rounded-full px-4 py-2 text-xs font-bold tracking-wide transition-colors',
                            active
                                ? 'bg-foreground text-background'
                                : 'text-theme-muted hover:text-foreground',
                        )}
                    >
                        {tab.label}
                    </Link>
                );
            })}
        </nav>
    );
}
