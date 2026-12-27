import type { Locator, Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { as, expect, open, test } from './helpers';

const dark = (page: Page) =>
    page.evaluate(() => document.documentElement.classList.contains('dark'));

/** Text that is hard to read against what is behind it, by axe's contrast rule. */
async function faint(page: Page, inside?: string) {
    const builder = new AxeBuilder({ page }).withRules(['color-contrast']);
    const result = await (inside ? builder.include(inside) : builder).analyze();

    return result.violations.flatMap((v) =>
        v.nodes.map((n) => {
            const d = n.any[0]?.data;

            return `${n.target} ${d?.fgColor} on ${d?.bgColor} = ${d?.contrastRatio}`;
        }),
    );
}

/** The brightness (0 to 255) of an element's own background. */
const brightness = (el: Locator) =>
    el.evaluate((node) => {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d')!;
        ctx.fillStyle = getComputedStyle(node).backgroundColor;
        ctx.fillRect(0, 0, 1, 1);
        const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;

        return a < 40 ? -1 : (r + g + b) / 3;
    });

test.describe('client', () => {
    test.use(as('client'));

    test('1.6.1 the theme changes at once and stays after a reload', async ({
        page,
    }) => {
        await open(page, '/dashboard');
        expect(await dark(page)).toBe(false);
        await page.getByRole('button', { name: 'Switch to dark mode' }).click();
        await expect.poll(() => dark(page)).toBe(true);
        await expect(page.locator('.client-glass-dark')).toBeVisible();
        await page.reload();
        expect(await dark(page)).toBe(true);
        await page
            .getByRole('button', { name: 'Switch to light mode' })
            .click();
        await expect.poll(() => dark(page)).toBe(false);
        await expect(page.locator('.client-glass')).toBeVisible();
    });

    test.describe('dark', () => {
        test.beforeEach(({ context }) =>
            context.addInitScript(() =>
                localStorage.setItem('preferred-theme', 'dark'),
            ),
        );

        for (const path of [
            '/dashboard',
            '/profile',
            '/order-drafts',
            '/projects',
            '/meetings',
            '/invoices',
            '/quotations',
            '/order-requests',
        ]) {
            test(`1.6.2 ${path} is readable in the dark theme`, async ({
                page,
            }) => {
                await page.emulateMedia({ reducedMotion: 'reduce' });
                await open(page, path);
                await page.waitForTimeout(1200);
                expect(await faint(page, '.client-glass-dark')).toEqual([]);

                // the chosen tab or main button of the ordering pages is blue
                const current = page.locator(
                    '.client-glass-dark [aria-current="page"]:visible',
                );

                if (await current.count()) {
                    const [r, , b] = await current.first().evaluate((el) =>
                        getComputedStyle(el)
                            .backgroundColor.match(/[\d.]+/g)!
                            .map(Number),
                    );
                    expect(b).toBeGreaterThan(r + 60);
                }
            });
        }

        test('1.6.3 dropdowns, dialogs and notices are dark and readable', async ({
            page,
        }) => {
            await page.emulateMedia({ reducedMotion: 'reduce' });
            await open(page, '/order-drafts');
            await page
                .getByRole('button', { name: /What do you need/ })
                .click();
            const list = page.getByRole('listbox');
            await expect(list).toBeVisible();
            await page.waitForTimeout(600);
            expect(await faint(page, '[role="listbox"]')).toEqual([]);
            expect(await brightness(list)).toBeLessThan(90);
            await page.keyboard.press('Escape');

            await page
                .getByRole('button', { name: /^Delete .* draft$/ })
                .first()
                .click();
            const dialog = page.getByRole('dialog');
            await expect(dialog).toBeVisible();
            await page.waitForTimeout(600);
            expect(await faint(page, '[role="dialog"]')).toEqual([]);
            expect(await brightness(dialog)).toBeLessThan(90);
            await dialog.getByRole('button', { name: 'Cancel' }).click();

            await open(page, '/dashboard');
            await page
                .getByRole('button', { name: 'Messages' })
                .or(page.getByRole('link', { name: 'Messages' }))
                .first()
                .click();
            await page.waitForTimeout(1500);
            expect(await faint(page, '.client-glass-dark')).toEqual([]);
        });
    });
});

test.describe('CMS', () => {
    test.use({ ...as('admin'), colorScheme: 'dark' });

    test('1.6.4 the CMS stays light on a dark computer, date pickers too', async ({
        page,
    }) => {
        for (const path of [
            '/admin',
            '/admin/dashboard',
            '/admin/expenses',
            '/admin/attendance',
        ]) {
            await open(page, path);
            expect(await dark(page), path).toBe(false);
            const schemes = await page
                .locator('input[type="date"], input[type="month"], html')
                .evaluateAll((all) =>
                    all.map((el) => getComputedStyle(el).colorScheme),
                );

            for (const scheme of schemes) {
                expect(scheme, path).not.toMatch(/dark/);
            }
        }
    });
});
