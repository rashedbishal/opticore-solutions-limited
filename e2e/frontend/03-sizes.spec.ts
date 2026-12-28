import type { Page } from '@playwright/test';
import { SIZES } from '../audit/sizes.mjs';
import { as, expect, open, test } from './helpers';

const settle = async (page: Page) => {
    await page.waitForTimeout(180);
};

async function expectNoPageOverflow(page: Page, label: string) {
    await settle(page);
    const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow, `${label}: sideways page overflow`).toBeLessThanOrEqual(1);
    await expect(page.locator('h1, h2, main').first()).toBeAttached();
}

test.describe('public 3.1.1', () => {
    test('3.1.1 public pages do not overflow at all 37 sizes', async ({
        page,
    }) => {
        test.setTimeout(180_000);
        await open(page, '/');

        for (const [name, width, height] of SIZES) {
            await page.setViewportSize({ width, height });
            await expectNoPageOverflow(page, name);
        }
    });
});

test.describe('signed-in 3.1.1-3.1.6', () => {
    test.describe('client', () => {
        test.use(as('client'));

        test('3.1.2 the client portal does not overflow at all 37 sizes', async ({
            page,
        }) => {
            test.setTimeout(180_000);
            await open(page, '/dashboard');

            for (const [name, width, height] of SIZES) {
                await page.setViewportSize({ width, height });
                await expectNoPageOverflow(page, name);
            }
        });
    });

    test.describe('staff', () => {
        test.use(as('staff'));

        test('3.1.3 the staff portal does not overflow at all 37 sizes', async ({
            page,
        }) => {
            test.setTimeout(180_000);
            await open(page, '/staff');

            for (const [name, width, height] of SIZES) {
                await page.setViewportSize({ width, height });
                await expectNoPageOverflow(page, name);
            }
        });

        test('3.1.6 the staff lock stays on screen and retains typed text at all 37 sizes', async ({
            page,
        }) => {
            test.setTimeout(180_000);
            await open(page, '/staff/tasks');
            await page.route('**/screen/lock', (route) =>
                route.fulfill({
                    status: 200,
                    contentType: 'application/json',
                    body: JSON.stringify({ locked: true }),
                }),
            );
            await page.evaluate(() =>
                window.dispatchEvent(new Event('opticore:lock-screen')),
            );
            await page.waitForTimeout(500);

            const lock = page.getByRole('dialog', { name: 'Screen locked' });
            await expect(lock).toBeVisible();
            await lock.locator('#lock-secret').fill('12');

            for (const [name, width, height] of SIZES) {
                await page.setViewportSize({ width, height });
                await settle(page);
                const box = await lock.boundingBox();
                expect(box, `${name}: lock window is missing`).not.toBeNull();
                expect(
                    box!.x,
                    `${name}: lock window is left of the screen`,
                ).toBeGreaterThanOrEqual(-1);
                expect(
                    box!.y,
                    `${name}: lock window is above the screen`,
                ).toBeGreaterThanOrEqual(-1);
                expect(
                    box!.x + box!.width,
                    `${name}: lock window is right of the screen`,
                ).toBeLessThanOrEqual(width + 1);
                expect(
                    box!.y + box!.height,
                    `${name}: lock window is below the screen`,
                ).toBeLessThanOrEqual(height + 1);
                await expect(lock.locator('#lock-secret')).toHaveValue('12');
            }

            await page.keyboard.press('Tab');
            await page.keyboard.press('Shift+Tab');
            await page.keyboard.press('Escape');
            expect(
                await page.evaluate(
                    () =>
                        !!document.activeElement?.closest(
                            '[role="dialog"][aria-label="Screen locked"]',
                        ),
                ),
            ).toBe(true);
        });
    });

    test.describe('CMS', () => {
        test.use(as('admin'));

        test('3.1.4 the CMS does not overflow at all 37 sizes', async ({
            page,
        }) => {
            test.setTimeout(180_000);
            await open(page, '/admin');

            for (const [name, width, height] of SIZES) {
                await page.setViewportSize({ width, height });
                await expectNoPageOverflow(page, name);
            }
        });

        test('3.1.5 a CMS dialog fits or scrolls at all 37 sizes and closes', async ({
            page,
        }) => {
            test.setTimeout(180_000);
            await open(page, '/admin/faqs');
            const opener = page.getByRole('button', { name: 'Add FAQ' });
            await opener.click();

            const dialog = page.getByRole('dialog', { name: 'Add FAQ' });
            await expect(dialog).toBeVisible();

            for (const [name, width, height] of SIZES) {
                await page.setViewportSize({ width, height });
                await settle(page);
                const box = await dialog.boundingBox();
                expect(box, `${name}: dialog is missing`).not.toBeNull();

                const within =
                    box!.x >= -1 &&
                    box!.y >= -1 &&
                    box!.x + box!.width <= width + 1 &&
                    box!.y + box!.height <= height + 1;
                const scrollInside = await dialog.evaluate((pane) => {
                    const style = getComputedStyle(pane);
                    const own =
                        style.overflowY === 'auto' ||
                        style.overflowY === 'scroll';
                    const child = [...pane.querySelectorAll('*')].some((el) => {
                        const s = getComputedStyle(el);

                        return (
                            s.overflowY === 'auto' || s.overflowY === 'scroll'
                        );
                    });

                    return own || child;
                });

                expect(
                    within || scrollInside,
                    `${name}: dialog is off screen and cannot scroll inside itself`,
                ).toBe(true);
            }

            await page.keyboard.press('Escape');
            await expect(dialog).toBeHidden();
        });
    });
});
