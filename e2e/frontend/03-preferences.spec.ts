import type { Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { as, expect, open, test } from './helpers';

const PAGES = [
    '/',
    '/about-us',
    '/contact',
    '/dashboard',
    '/profile',
    '/order-drafts',
    '/staff',
    '/staff/tasks',
    '/admin',
    '/admin/employees',
] as const;

async function expectNoSidewaysScroll(page: Page, path: string) {
    await open(page, path);

    const overflow = await page.evaluate(
        () =>
            document.documentElement.scrollWidth -
            document.documentElement.clientWidth,
    );
    expect(
        overflow,
        `${path} scrolls sideways at this zoom size`,
    ).toBeLessThanOrEqual(1);
}

test.describe('3.5.1 browser zoom to 200%', () => {
    test.use({ viewport: { width: 720, height: 450 } });

    for (const path of PAGES) {
        test(`${path} remains usable without sideways scrolling`, async ({
            page,
        }) => {
            await expectNoSidewaysScroll(page, path);

            await expect(page.locator('body')).toBeVisible();
        });
    }
});

test.describe('3.5.2 browser zoom to 400%', () => {
    test.use({ viewport: { width: 360, height: 225 } });

    for (const path of PAGES.slice(0, 6)) {
        test(`${path} becomes a usable single column`, async ({ page }) => {
            await expectNoSidewaysScroll(page, path);

            const overflowInsideMain = await page.evaluate(() => {
                const main = document.querySelector('main');

                if (!main) {
                    return 0;
                }

                return [
                    ...main.querySelectorAll<HTMLElement>('button, a, input'),
                ].filter((element) => {
                    const box = element.getBoundingClientRect();

                    return box.width > 1 && box.right > window.innerWidth + 1;
                }).length;
            });
            expect(overflowInsideMain).toBe(0);
        });
    }
});

test.describe('3.5.4 reduced motion', () => {
    test.use(as('admin'));

    test('large movements stop and controls lose transform motion', async ({
        page,
    }) => {
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await open(page, '/admin');

        expect(
            await page.evaluate(
                () =>
                    window.matchMedia('(prefers-reduced-motion: reduce)')
                        .matches,
            ),
        ).toBe(true);

        const moving = await page.evaluate(() =>
            [...document.querySelectorAll<HTMLElement>('*')]
                .filter((element) => {
                    const style = getComputedStyle(element);
                    const box = element.getBoundingClientRect();

                    return (
                        box.width > 64 &&
                        box.height > 64 &&
                        style.animationIterationCount !== '1' &&
                        style.animationName !== 'none'
                    );
                })
                .slice(0, 20)
                .map((element) => ({
                    tag: element.tagName,
                    className: element.className,
                    animation: getComputedStyle(element).animation,
                })),
        );
        expect(moving).toEqual([]);

        const control = page.locator('main button, main a').first();
        await control.hover();
        const transform = await control.evaluate(
            (element) => getComputedStyle(element).transform,
        );
        expect(['none', 'matrix(1, 0, 0, 1, 0, 0)']).toContain(transform);
    });
});

test.describe('3.5.5 increase contrast', () => {
    test.use(as('client'));

    test('client controls become stronger and use a high-contrast sheet', async ({
        page,
    }) => {
        await page.emulateMedia({ contrast: 'more' });
        await open(page, '/order-drafts');

        expect(
            await page.evaluate(
                () => window.matchMedia('(prefers-contrast: more)').matches,
            ),
        ).toBe(true);

        const trigger = page
            .locator('main button[aria-haspopup="listbox"]')
            .first();
        await trigger.click();

        const sheet = page.getByRole('listbox');
        await expect(sheet).toBeVisible();
        const style = await sheet.evaluate((element) => {
            const css = getComputedStyle(element);

            return {
                background: css.backgroundColor,
                borderWidth: css.borderTopWidth,
            };
        });
        expect(style.background).toBe('rgb(255, 255, 255)');
        expect(parseFloat(style.borderWidth)).toBeGreaterThanOrEqual(1);
    });
});

test.describe('3.5.8 text contrast', () => {
    const CHECKS = [
        { area: null, paths: ['/', '/about-us', '/contact'] },
        { area: 'admin' as const, paths: ['/admin', '/admin/employees'] },
        { area: 'staff' as const, paths: ['/staff', '/staff/tasks'] },
        {
            area: 'client' as const,
            paths: ['/dashboard', '/profile', '/order-drafts'],
        },
    ];

    for (const check of CHECKS) {
        test.describe(check.area ?? 'public', () => {
            if (check.area) {
                test.use(as(check.area));
            }

            for (const path of check.paths) {
                test(`${path} meets automated text contrast rules`, async ({
                    page,
                }) => {
                    await open(page, path);
                    const result = await new AxeBuilder({ page })
                        .withRules(['color-contrast'])
                        .analyze();

                    expect(
                        result.violations.flatMap((violation) =>
                            violation.nodes.map(
                                (node) =>
                                    `${node.target.join(' ')} ${node.any[0]?.data?.fgColor ?? ''} on ${
                                        node.any[0]?.data?.bgColor ?? ''
                                    } = ${node.any[0]?.data?.contrastRatio ?? ''}`,
                            ),
                        ),
                    ).toEqual([]);
                });
            }
        });
    }
});
