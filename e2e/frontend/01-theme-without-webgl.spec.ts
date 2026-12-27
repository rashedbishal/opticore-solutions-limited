import type { Page } from '@playwright/test';
import { as, expect, open, test } from './helpers';

// (the frontend project runs without WebGL)
test.use(as('admin'));

test('1.1.9 without WebGL the layout is the same, with frosted glass', async ({
    page,
}) => {
    await open(page, '/admin/invoices');
    await expect(page.locator('html')).not.toHaveClass(/cms-gl( |$)/);
    // frosted: the panels blur what is behind them
    expect(
        await page
            .locator('main *')
            .evaluateAll(
                (all) =>
                    all.filter((el) =>
                        /blur/.test(getComputedStyle(el).backdropFilter),
                    ).length,
            ),
    ).toBeGreaterThan(0);
    expect(
        await page.evaluate(
            () => document.documentElement.scrollWidth - innerWidth,
        ),
    ).toBeLessThanOrEqual(0);

    // a delete question shows a red button with white text, a main button is blue
    await open(page, '/admin/brands');
    await page
        .getByRole('button', { name: /delete/i })
        .first()
        .click();
    const colours = async (el: ReturnType<Page['getByRole']>) =>
        el.evaluate((node) => {
            const style = getComputedStyle(node);
            const nums = (s: string) => (s.match(/[\d.]+/g) ?? []).map(Number);

            return {
                text: nums(style.color),
                back: nums(
                    style.backgroundImage === 'none'
                        ? style.backgroundColor
                        : style.backgroundImage.slice(
                              style.backgroundImage.indexOf('rgb'),
                          ),
                ),
            };
        });
    const red = await colours(
        page.getByRole('dialog').getByRole('button', { name: /^delete/i }),
    );
    expect(red.back[0]).toBeGreaterThan(red.back[2] + 60);
    expect(Math.min(...red.text.slice(0, 3))).toBeGreaterThan(240);
    await page.keyboard.press('Escape');

    await open(page, '/admin/website-settings');
    const blue = await colours(
        page.locator('main').getByRole('button', { name: /^save/i }).first(),
    );
    expect(blue.back[2]).toBeGreaterThan(blue.back[0] + 60);
    expect(Math.min(...blue.text.slice(0, 3))).toBeGreaterThan(240);
});
