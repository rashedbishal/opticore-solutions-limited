import type { AdminSection } from '@/types';
import { describe, expect, it } from 'vitest';
import { cmsBreadcrumbs } from '@/lib/cmsBreadcrumbs';

const section = (
    key: string,
    label: string,
    modules: [string, string][],
): AdminSection => ({
    key,
    label,
    role: '',
    description: '',
    planned: [],
    modules: modules.map(([name, href]) => ({
        key: name,
        label: name,
        href,
        external: false,
    })),
});

const sections = [
    section('governance', 'Governance', [
        ['Configuration', '/admin/configuration'],
    ]),
    section('production', 'Production', [['Projects', '/admin/projects']]),
    section('operations-control', 'Operations control', [
        ['Invoices', '/admin/invoices'],
    ]),
];

const steps = (url: string, title?: string) =>
    cmsBreadcrumbs({ url, title, sections }).map((c) => [c.label, c.href]);

describe('cmsBreadcrumbs', () => {
    it('shows the whole route, each step linking to what it names', () => {
        expect(
            steps('/admin/configuration/restore', 'Restore a backup'),
        ).toEqual([
            ['CMS', '/admin'],
            ['Governance', '/admin/sections/governance'],
            ['Configuration', '/admin/configuration'],
            ['Restore a backup', undefined],
        ]);
    });

    it('ends at the module on its own page', () => {
        expect(steps('/admin/invoices?page=2', 'Invoices')).toEqual([
            ['CMS', '/admin'],
            ['Operations control', '/admin/sections/operations-control'],
            ['Invoices', undefined],
        ]);
    });

    it('passes through a record that has pages below it', () => {
        expect(steps('/admin/projects/12/files', 'Project files')).toEqual([
            ['CMS', '/admin'],
            ['Production', '/admin/sections/production'],
            ['Projects', '/admin/projects'],
            ['Project', '/admin/projects/12'],
            ['Project files', undefined],
        ]);
    });

    it('puts a screen with its own address under its module', () => {
        expect(steps('/admin/retainers', 'Retainers')[2]).toEqual([
            'Invoices',
            '/admin/invoices',
        ]);
    });

    it('handles the home and a section page', () => {
        expect(steps('/admin', 'Sections')).toEqual([['CMS', undefined]]);
        expect(steps('/admin/sections/governance', 'Section')).toEqual([
            ['CMS', '/admin'],
            ['Governance', undefined],
        ]);
    });
});
