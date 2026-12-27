import { Link, usePage } from '@inertiajs/react';
import { Menu, X } from 'lucide-react';
import { useState } from 'react';
import { cn } from '@/lib/utils';

const TABS: {
    label: string;
    href: string;
    prefix: string;
    feature?: string;
}[] = [
    {
        label: 'Start an order',
        href: '/order-drafts',
        prefix: '/order-drafts',
        feature: 'ordering',
    },
    {
        label: 'My requests',
        href: '/order-requests',
        prefix: '/order-requests',
    },
    { label: 'My quotations', href: '/quotations', prefix: '/quotations' },
    { label: 'My invoices', href: '/invoices', prefix: '/invoices' },
    { label: 'My projects', href: '/projects', prefix: '/projects' },
    {
        label: 'My meetings',
        href: '/meetings',
        prefix: '/meetings',
        feature: 'meetings',
    },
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

/** Shared sub-navigation for the client's ordering pages. Phones get one button that names the page and opens it. */
export default function OrderTabs() {
    const { url = '', props } = usePage();
    const [open, setOpen] = useState(false);
    // features switched off for this company are left out of the menu
    const off = ((props as { disabledFeatures?: string[] }).disabledFeatures ??
        []) as string[];
    const path = url.split('?')[0];
    const current = TABS.find(
        (tab) => path === tab.prefix || path.startsWith(`${tab.prefix}/`),
    );

    return (
        <div className="mb-8 border-b border-theme pb-3">
            <button
                type="button"
                aria-expanded={open}
                aria-controls="order-menu"
                onClick={() => setOpen(!open)}
                className="flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold md:hidden"
            >
                {open ? (
                    <X className="h-4 w-4" />
                ) : (
                    <Menu className="h-4 w-4" />
                )}
                {current?.label ?? 'Menu'}
            </button>
            <nav
                id="order-menu"
                aria-label="Ordering"
                className={cn(
                    'grid-cols-2 gap-2 max-md:mt-3 md:flex md:flex-wrap',
                    open ? 'grid' : 'hidden',
                )}
            >
                {TABS.filter(
                    (tab) => !tab.feature || !off.includes(tab.feature),
                ).map((tab) => (
                    <Link
                        key={tab.href}
                        href={tab.href}
                        aria-current={tab === current ? 'page' : undefined}
                        onClick={() => setOpen(false)}
                        className={cn(
                            'rounded-full px-4 py-2 text-xs font-bold transition-colors',
                            tab === current
                                ? 'bg-foreground text-background'
                                : 'text-theme-muted hover:text-foreground',
                        )}
                    >
                        {tab.label}
                    </Link>
                ))}
            </nav>
        </div>
    );
}
