import type { AdminSection } from '@/types';
import type { User } from '@/types/auth';
import type { LucideIcon } from 'lucide-react';
import {
    CheckCheck,
    ListChecks,
    Lock,
    MonitorSmartphone,
    ShieldCheck,
    Trash2,
} from 'lucide-react';

/**
 * Security and oversight pages that are not CMS modules on the server (AdminSections). They used to be a row of
 * plain links under the section cards; here they get a place (frontend only, the server is unchanged):
 * - oversight pages belong to the Governance section (its page and its sidebar);
 * - the admin's own account security sits in the sidebar's account card, for everyone.
 * Visibility mirrors the pages' own server checks, so nobody sees a link they cannot open, and nobody loses one.
 */
export type CmsExtraLink = {
    name: string;
    href: string;
    icon: LucideIcon;
    /** the page refuses everyone but the mother admin and full-access admins */
    motherOrFull?: boolean;
};

export const GOVERNANCE_SECTION_KEY = 'governance';

export const GOVERNANCE_EXTRA_LINKS: CmsExtraLink[] = [
    {
        name: 'Locked accounts',
        href: '/admin/locked-accounts',
        icon: Lock,
        motherOrFull: true,
    },
    {
        name: 'Actions that need a reason',
        href: '/screen/reasons',
        icon: ListChecks,
        motherOrFull: true,
    },
    {
        name: 'Changes waiting for approval',
        href: '/screen/edit-approvals',
        icon: CheckCheck,
    },
    { name: 'Recycle bin', href: '/screen/recycle-bin', icon: Trash2 },
];

export const ACCOUNT_LINKS: CmsExtraLink[] = [
    { name: 'Two-step sign-in', href: '/two-factor/setup', icon: ShieldCheck },
    {
        name: 'Signed-in devices',
        href: '/screen/sessions',
        icon: MonitorSmartphone,
    },
];

const motherOrFull = (user: User | undefined): boolean =>
    user?.is_super_admin === true || user?.full_access === true;

const holdsGovernance = (sections: AdminSection[] | null | undefined) =>
    (sections ?? []).some((s) => s.key === GOVERNANCE_SECTION_KEY);

/** The Governance extras this admin may open. */
export function governanceExtras(user: User | undefined): CmsExtraLink[] {
    return GOVERNANCE_EXTRA_LINKS.filter(
        (link) => !link.motherOrFull || motherOrFull(user),
    );
}

/**
 * The account card's links: the admin's own security, plus, for admins who cannot open Governance, the oversight
 * pages they could reach before (so no one loses a link).
 */
export function accountLinks(
    user: User | undefined,
    sections: AdminSection[] | null | undefined,
): CmsExtraLink[] {
    return holdsGovernance(sections)
        ? ACCOUNT_LINKS
        : [...ACCOUNT_LINKS, ...governanceExtras(user)];
}

/** Whether a path is one of the Governance extras (their pages then show the Governance sidebar). */
/** The name of the extra or account screen at this address (for the top bar's page indicator), if it is one. */
export function extraLinkName(path: string): string | undefined {
    return [...GOVERNANCE_EXTRA_LINKS, ...ACCOUNT_LINKS].find((link) =>
        path.startsWith(link.href),
    )?.name;
}

export function isGovernanceExtraPath(path: string): boolean {
    return GOVERNANCE_EXTRA_LINKS.some((link) => path.startsWith(link.href));
}
