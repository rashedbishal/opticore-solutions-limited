/**
 * The trail in the CMS top bar, built from the address: CMS › section › module › pages in between › this page.
 * Every step but the last is a link to exactly the page it names.
 */
import type { AdminSection } from '@/types';
import { extraLinkName, isGovernanceExtraPath } from './cmsExtraLinks';

export type Crumb = { label: string; href?: string };

/** Screens that belong to a module although their address does not start with the module's. */
const BELONGS_TO: Record<string, string> = {
    '/admin/retainers': '/admin/invoices',
    '/admin/service-orders': '/admin/invoices',
    '/admin/employee-setup': '/admin/employees',
    '/admin/lead-settings': '/admin/leads',
};

/** A record's number or ULID in an address. */
const ID = '(\\d+|[0-9a-hjkmnp-tv-z]{26})';

/** Pages that have pages of their own below them, so they can be a step on the way. */
const STEPS: [RegExp, string][] = [
    [/^\/admin\/projects\/templates$/, 'Templates'],
    [new RegExp(`^/admin/projects/${ID}$`, 'i'), 'Project'],
    [new RegExp(`^/admin/order-requests/${ID}$`, 'i'), 'Order request'],
    [new RegExp(`^/admin/tasks/${ID}$`, 'i'), 'Task'],
    [/^\/admin\/leads\/imports$/, 'Imports'],
    [/^\/admin\/leads\/sources$/, 'Lead sources'],
];

const under = (path: string, base: string) =>
    path === base || path.startsWith(`${base}/`);

export function cmsBreadcrumbs({
    url,
    title,
    sections,
    activeSection,
}: {
    url: string;
    title?: string;
    sections: AdminSection[] | null | undefined;
    activeSection?: string | null;
}): Crumb[] {
    const path = url.split(/[?#]/)[0].replace(/\/+$/, '') || '/';
    const trail: Crumb[] = [{ label: 'CMS', href: '/admin' }];

    if (path === '/admin') {
        return [{ label: 'CMS' }];
    }

    const alias = Object.keys(BELONGS_TO).find((from) => under(path, from));
    const lookup = alias ? path.replace(alias, BELONGS_TO[alias]) : path;

    // the module whose address is the longest start of this one
    const found = (sections ?? [])
        .flatMap((section) =>
            section.modules.map((module) => ({ section, module })),
        )
        .filter(({ module }) => under(lookup, module.href))
        .sort((a, b) => b.module.href.length - a.module.href.length)[0];

    const sectionKey = path.startsWith('/admin/sections/')
        ? path.split('/')[3]
        : (found?.section.key ??
          activeSection ??
          (isGovernanceExtraPath(path) ? 'governance' : null));
    const section = (sections ?? []).find((s) => s.key === sectionKey);

    if (section) {
        trail.push({
            label: section.label,
            href: `/admin/sections/${section.key}`,
        });
    }

    if (path.startsWith('/admin/sections/')) {
        return ending(trail, section ? trail.pop()!.label : title);
    }

    if (found) {
        const { label, href } = found.module;

        if (path === href) {
            return ending(trail, label);
        }

        trail.push({ label, href });

        // lead source screens under other addresses still come by way of the list of sources
        if (
            /^\/admin\/(lead-settings\/sources|leads\/ad-sources)\//.test(path)
        ) {
            trail.push({ label: 'Lead sources', href: '/admin/leads/sources' });
        }

        const parts = path.split('/');

        for (let end = 2; end < parts.length; end++) {
            const step = parts.slice(0, end).join('/');
            const known = STEPS.find(([pattern]) => pattern.test(step));

            if (known && step !== href) {
                trail.push({ label: known[1], href: step });
            }
        }
    }

    return ending(trail, title ?? extraLinkName(path));
}

/** The trail with this page, which is not a link, at its end. */
function ending(trail: Crumb[], label: string | undefined): Crumb[] {
    return label ? [...trail, { label }] : trail;
}
