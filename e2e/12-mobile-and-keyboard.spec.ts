import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

// UX-08 (mobile first) and UX-09 (keyboard and screen readers): the public
// pages on a phone-sized screen, and a keyboard-only walk through each one.
const PAGES = ['/', '/about-us', '/faq', '/blogs', '/contact', '/career'];

test.describe('On a phone', () => {
    test.use({ viewport: { width: 375, height: 812 }, hasTouch: true });

    for (const path of PAGES) {
        test(`${path} fits the screen and has no automatic accessibility violations`, async ({
            page,
        }) => {
            await page.goto(path);
            await page.waitForLoadState('networkidle');

            // Nothing may push the page wider than the screen.
            const overflow = await page.evaluate(
                () =>
                    document.documentElement.scrollWidth -
                    document.documentElement.clientWidth,
            );
            expect(overflow, 'the page scrolls sideways').toBeLessThanOrEqual(
                1,
            );

            const results = await new AxeBuilder({ page }).analyze();
            expect(
                results.violations,
                results.violations
                    .map((v) => `[${v.impact}] ${v.id}: ${v.help}`)
                    .join('\n'),
            ).toEqual([]);
        });
    }
});

test.describe('With only a keyboard', () => {
    for (const path of PAGES) {
        test(`${path} can be walked through with Tab and every stop shows where it is`, async ({
            page,
        }) => {
            await page.goto(path);
            await page.waitForLoadState('networkidle');

            const stops: string[] = [];

            for (let i = 0; i < 12; i++) {
                await page.keyboard.press('Tab');
                const stop = await page.evaluate(() => {
                    const el = document.activeElement as HTMLElement | null;

                    if (!el || el === document.body) {
                        return null;
                    }

                    const style = getComputedStyle(el);
                    const outlined =
                        (style.outlineStyle !== 'none' &&
                            parseFloat(style.outlineWidth) > 0) ||
                        style.boxShadow !== 'none' ||
                        el.matches(':focus-visible');

                    return `${el.tagName.toLowerCase()}|${outlined}|${(el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 30)}`;
                });

                if (stop) {
                    stops.push(stop);
                }
            }

            expect(stops.length, 'Tab reached nothing').toBeGreaterThan(3);
            expect(
                stops.filter((s) => s.split('|')[1] === 'false'),
                'stops with no visible focus',
            ).toEqual([]);
        });
    }
});
