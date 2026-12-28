import type { Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { as, expect, open, test } from './helpers';

const PUBLIC_PAGES = ['/', '/about-us', '/contact', '/blogs', '/careers'];

const AREA_PAGES = {
    admin: ['/admin', '/admin/employees', '/admin/tasks', '/admin/clients'],
    staff: ['/staff', '/staff/tasks', '/staff/leave', '/staff/profile'],
    client: ['/dashboard', '/profile', '/order-drafts', '/quotations'],
} as const;

async function axeAAndAA(page: Page) {
    const result = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze();

    return result.violations.map(
        (violation) =>
            `[${violation.impact}] ${violation.id}: ${violation.help} (${violation.nodes
                .map((node) => node.target.join(' '))
                .join(', ')})`,
    );
}

test.describe('3.4.1 automatic accessibility check', () => {
    for (const path of PUBLIC_PAGES) {
        test(`public page ${path} has no WCAG A or AA violations`, async ({
            page,
        }) => {
            await open(page, path);
            expect(await axeAAndAA(page)).toEqual([]);
        });
    }

    for (const area of ['admin', 'staff', 'client'] as const) {
        test.describe(area, () => {
            test.use(as(area));

            for (const path of AREA_PAGES[area]) {
                test(`${path} has no WCAG A or AA violations`, async ({
                    page,
                }) => {
                    if (
                        area === 'admin' &&
                        ['/admin/employees', '/admin/clients'].includes(path)
                    ) {
                        test.fail(
                            true,
                            'Known CMS contrast faults remain on status chips and muted pagination text',
                        );
                    }

                    await open(page, path);
                    expect(await axeAAndAA(page)).toEqual([]);
                });
            }
        });
    }
});

test.describe('3.4.8 images have fitting alternative text', () => {
    for (const path of [
        '/',
        '/about-us',
        '/profile',
        '/dashboard',
        '/staff/profile',
        '/admin',
    ]) {
        test(`${path} gives every image an alt or an intentional decorative label`, async ({
            page,
        }) => {
            await open(page, path);

            const missing = await page.evaluate(() =>
                [...document.querySelectorAll('img')]
                    .filter((image) => {
                        const box = image.getBoundingClientRect();

                        return (
                            box.width > 1 &&
                            box.height > 1 &&
                            !image.hasAttribute('alt')
                        );
                    })
                    .map((image) => image.getAttribute('src') || '<no source>'),
            );
            expect(missing).toEqual([]);

            const unlabeledSvgImages = await page.evaluate(() =>
                [...document.querySelectorAll('svg[role="img"]')]
                    .filter(
                        (svg) =>
                            !svg.getAttribute('aria-label') &&
                            !svg.getAttribute('aria-labelledby') &&
                            !svg.textContent?.trim(),
                    )
                    .map((svg) => svg.outerHTML.slice(0, 120)),
            );
            expect(unlabeledSvgImages).toEqual([]);
        });
    }
});
