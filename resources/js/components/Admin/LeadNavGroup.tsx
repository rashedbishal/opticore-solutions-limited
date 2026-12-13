import type { LucideIcon } from 'lucide-react';
import { Link } from '@inertiajs/react';
import { AnimatePresence, m as motion } from 'framer-motion';
import {
    ChevronDown,
    MessageSquareText,
    Coins,
    Inbox,
    ListOrdered,
    Radio,
    SlidersHorizontal,
    Tags,
    Upload,
    BarChart3,
    Gauge,
    PhoneCall,
    Smartphone,
    ListPlus,
    Target,
} from 'lucide-react';
import { useState } from 'react';
import { canManageLeadSettings, canUseLeads, leadRole } from '@/lib/leadAccess';
import callingAppSettings from '@/routes/admin/lead-settings/calling-app';
import currencies from '@/routes/admin/lead-settings/currencies';
import general from '@/routes/admin/lead-settings/general';
import statuses from '@/routes/admin/lead-settings/statuses';
import leads from '@/routes/admin/leads';
import catalog from '@/routes/admin/leads/catalog';
import imports from '@/routes/admin/leads/imports';
import leadSources from '@/routes/admin/leads/sources';
import templates from '@/routes/admin/leads/templates';

type LeadAdmin =
    | { is_super_admin?: boolean; lead_role?: string | null }
    | undefined;

interface LeadNavLink {
    name: string;
    href: string;
    icon: LucideIcon;
    /** 'settings' = mother admin, 'manager' = managers, 'leads' = any lead role. */
    section: 'leads' | 'manager' | 'settings' | 'manager-settings';
    /** Overrides the default "path starts with href" active check. */
    isActive?: (path: string) => boolean;
}

/**
 * Every page of the lead system, in sidebar order.
 */
const LEAD_NAV_LINKS: LeadNavLink[] = [
    {
        name: 'All Leads',
        href: leads.index.url(),
        icon: Inbox,
        section: 'leads',
        // The list and each lead's own page, but not the other lead pages.
        isActive: (path) =>
            path === leads.index.url() ||
            /^\/admin\/leads\/[0-9A-Za-z]{26}$/.test(path),
    },
    {
        name: 'Reports',
        href: leads.reports.index.url(),
        icon: BarChart3,
        section: 'manager',
    },
    {
        name: 'Scoring Rules',
        href: leads.scoring.index.url(),
        icon: Gauge,
        section: 'manager-settings',
    },
    {
        name: 'Calling',
        href: leads.calling.index.url(),
        icon: PhoneCall,
        section: 'manager-settings',
    },
    {
        name: 'Import',
        href: imports.index.url(),
        icon: Upload,
        section: 'manager',
    },
    {
        name: 'Tags',
        href: catalog.tags.url(),
        icon: Tags,
        section: 'manager-settings',
    },
    {
        name: 'Custom Fields',
        href: catalog.fields.url(),
        icon: ListPlus,
        section: 'manager-settings',
    },
    {
        name: 'Calling app',
        href: leads.callingApp.index.url(),
        icon: Smartphone,
        section: 'leads',
    },
    {
        name: 'Templates',
        href: templates.index.url(),
        icon: MessageSquareText,
        section: 'manager-settings',
    },
    {
        name: 'Lead Sources',
        href: leadSources.index.url(),
        icon: Radio,
        // Under Settings, but managers see it too (read-only).
        section: 'manager-settings',
    },
    {
        name: 'General',
        href: general.edit.url(),
        icon: SlidersHorizontal,
        section: 'settings',
    },
    {
        name: 'Statuses',
        href: statuses.index.url(),
        icon: ListOrdered,
        section: 'settings',
    },
    {
        name: 'Calling app settings',
        href: callingAppSettings.edit.url(),
        icon: Smartphone,
        section: 'settings',
    },
    {
        name: 'Currencies',
        href: currencies.index.url(),
        icon: Coins,
        section: 'settings',
    },
];

const STORAGE_KEY = 'cms-leads-group';

export function visibleLeadNavLinks(admin: LeadAdmin): LeadNavLink[] {
    return LEAD_NAV_LINKS.filter((link) =>
        link.section === 'settings'
            ? canManageLeadSettings(admin)
            : link.section === 'manager' || link.section === 'manager-settings'
              ? leadRole(admin) === 'manager'
              : canUseLeads(admin),
    );
}

interface Props {
    admin: LeadAdmin;
    currentPath: string;
}

/**
 * The "Leads" fold-out group in the CMS sidebar. Opens automatically on any
 * lead page and otherwise remembers whether it was left open.
 */
export default function LeadNavGroup({ admin, currentPath }: Props) {
    const links = visibleLeadNavLinks(admin);
    const isSettings = (link: LeadNavLink) =>
        link.section === 'settings' || link.section === 'manager-settings';
    const leadLinks = links.filter((link) => !isSettings(link));
    const settingsLinks = links.filter(isSettings);
    const isLinkActive = (link: LeadNavLink) =>
        link.isActive
            ? link.isActive(currentPath)
            : currentPath.startsWith(link.href);
    const groupActive = links.some(isLinkActive);

    const [open, setOpen] = useState<boolean>(() => {
        if (groupActive) {
            return true;
        }

        try {
            return localStorage.getItem(STORAGE_KEY) === 'open';
        } catch {
            return false;
        }
    });

    if (links.length === 0) {
        return null;
    }

    const toggle = () => {
        const next = !open;
        setOpen(next);

        try {
            localStorage.setItem(STORAGE_KEY, next ? 'open' : 'closed');
        } catch {
            // Storage unavailable — the group just won't remember its state.
        }
    };

    const renderLink = (link: LeadNavLink) => {
        const active = isLinkActive(link);

        return (
            <Link
                key={link.href}
                data-plain
                href={link.href}
                className={`cms-nav-link cms-nav-sub ${active ? 'is-active' : ''}`}
            >
                <link.icon className="cms-nav-icon" />
                <span className="cms-nav-text">{link.name}</span>
            </Link>
        );
    };

    return (
        <div>
            <button
                type="button"
                data-plain
                onClick={toggle}
                aria-expanded={open}
                className={`cms-nav-link w-full ${groupActive && !open ? 'is-active' : ''}`}
            >
                <Target className="cms-nav-icon" />
                <span className="cms-nav-text">Leads</span>
                <ChevronDown
                    className={`ml-auto h-3.5 w-3.5 shrink-0 transition-transform duration-300 ${open ? 'rotate-180' : ''}`}
                />
            </button>

            <AnimatePresence initial={false}>
                {open && (
                    <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                        className="overflow-hidden"
                    >
                        <div className="space-y-0.5 py-1">
                            {leadLinks.map(renderLink)}
                            {settingsLinks.length > 0 && (
                                <>
                                    <p className="cms-side-label px-9 pt-2 pb-1">
                                        Settings
                                    </p>
                                    {settingsLinks.map(renderLink)}
                                </>
                            )}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
