import type { Page } from '@playwright/test';
import { as, expect, open, test } from './helpers';

const PHONE = { width: 375, height: 667 };

test.describe('staff', () => {
    test.use(as('staff'));
    const nav = (page: Page) =>
        page.getByRole('navigation', { name: 'Staff portal' });

    test('1.4.1 every navigation item opens its page and is marked', async ({
        page,
    }) => {
        test.setTimeout(90_000);
        await open(page, '/staff');
        const hrefs = await nav(page)
            .locator('a')
            .evaluateAll((all) => all.map((a) => a.getAttribute('href') ?? ''));
        expect(hrefs.length).toBeGreaterThan(10);
        const pill = page.locator('#staff-menu .cms-nav-pill');

        for (const href of hrefs) {
            const link = nav(page).locator(`a[href="${href}"]`);
            await link.click();
            await expect(page).toHaveURL(new RegExp(`${href}$`));
            await expect(page.locator('main h1').first()).toBeVisible();
            await expect(
                nav(page).locator('[aria-current="page"]'),
            ).toHaveCount(1);
            await expect(link).toHaveAttribute('aria-current', 'page');
            // the header names the page
            await expect(page.locator('header')).toContainText(
                (await link.textContent())!.trim(),
            );
            // the blue pill has travelled onto the chosen item
            await expect
                .poll(async () => {
                    const [a, b] = await Promise.all([
                        pill.boundingBox(),
                        link.boundingBox(),
                    ]);

                    return a && b ? Math.abs(a.y - b.y) : 99;
                })
                .toBeLessThan(2);
            const [r, , b] = await pill.evaluate((el) =>
                getComputedStyle(el)
                    .borderTopColor.match(/[\d.]+/g)!
                    .map(Number),
            );
            expect(b, `${href} is not blue`).toBeGreaterThan(r + 60);
        }
    });

    test.describe('phone', () => {
        test.use({ viewport: PHONE });

        test('1.4.2 the menu closes after a choice, outside and with Escape', async ({
            page,
        }) => {
            await open(page, '/staff');
            const button = page.locator('[aria-controls="staff-menu"]');
            const panel = page.locator('#staff-menu');
            const closed = async () => {
                await expect(button).toHaveAttribute('aria-expanded', 'false');
                await expect(panel).not.toBeInViewport();
            };
            await closed();

            await button.click();
            await expect(nav(page)).toBeInViewport();
            await nav(page).getByRole('link', { name: 'Leave' }).click();
            await expect(page).toHaveURL(/\/staff\/leave$/);
            await expect(page.locator('header')).toContainText('Leave');
            await closed();

            await button.click();
            await expect(nav(page)).toBeInViewport();
            await page.keyboard.press('Escape');
            await closed();
            await expect(button).toBeFocused();

            await button.click();
            await expect(nav(page)).toBeInViewport();
            await page.mouse.click(PHONE.width - 12, PHONE.height / 2);
            await closed();
        });
    });
});

test.describe('client', () => {
    test.use(as('client'));

    const panel = (page: Page) =>
        page.getByRole('navigation', { name: 'My workspace' });

    test('1.4.3 every panel item opens its page and is marked', async ({
        page,
    }) => {
        test.setTimeout(90_000);
        await open(page, '/dashboard');
        const hrefs = await panel(page)
            .locator('a')
            .evaluateAll((all) => all.map((a) => a.getAttribute('href') ?? ''));
        expect(hrefs.length).toBeGreaterThanOrEqual(6);
        const pill = page.locator('#client-menu .cms-nav-pill');

        for (const href of hrefs) {
            const link = panel(page).locator(`a[href="${href}"]`);
            await link.click();
            await expect(page).toHaveURL((url) => url.pathname === href);
            await expect(page.locator('h1').first()).toBeAttached();
            await expect(page).not.toHaveTitle(/40\d|500/);
            await expect(link).toHaveAttribute('aria-current', 'page');
            await expect
                .poll(async () => {
                    const [a, b] = await Promise.all([
                        pill.boundingBox(),
                        link.boundingBox(),
                    ]);

                    return a && b ? Math.abs(a.y - b.y) : 99;
                })
                .toBeLessThan(2);
        }

        // the website is one click away
        const site = page.getByRole('navigation', { name: 'Our website' });

        for (const href of await site
            .locator('a')
            .evaluateAll((all) =>
                all.map((a) => a.getAttribute('href') ?? ''),
            )) {
            const reply = await page.request.get(href);
            expect(reply.status(), href).toBe(200);
        }
    });

    test('1.4.4 on a tablet the menu button is shown and the logo is whole', async ({
        page,
    }) => {
        for (const width of [768, 820, 912, 1023]) {
            await page.setViewportSize({ width, height: 1100 });
            await open(page, '/dashboard');
            const button = page.locator('[aria-controls="client-menu"]');
            await expect(button).toBeInViewport();
            await button.click();
            const ratio = await page
                .locator('#client-menu img:visible')
                .first()
                .evaluate((el) => el.clientWidth / el.clientHeight);
            // the file is 623 by 168
            expect(Math.abs(ratio - 623 / 168)).toBeLessThan(0.4);
        }
    });

    test('1.4.5 on a phone the menu closes after a choice, outside and with Escape', async ({
        page,
    }) => {
        await page.setViewportSize(PHONE);
        await open(page, '/dashboard');
        const button = page.locator('[aria-controls="client-menu"]');
        const menu = page.locator('#client-menu');
        const closed = async () => {
            await expect(button).toHaveAttribute('aria-expanded', 'false');
            await expect(menu).not.toBeInViewport();
        };
        await closed();

        await button.click();
        await expect(panel(page)).toBeInViewport();
        await panel(page).getByRole('link', { name: 'My invoices' }).click();
        await expect(page).toHaveURL(/\/invoices$/);
        await closed();

        await button.click();
        await expect(panel(page)).toBeInViewport();
        await page.keyboard.press('Escape');
        await closed();
        await expect(button).toBeFocused();

        await button.click();
        await expect(panel(page)).toBeInViewport();
        await page.mouse.click(PHONE.width - 12, PHONE.height / 2);
        await closed();
    });

    test('1.4.6 every footer link leads to a real page', async ({ page }) => {
        // the portal has no footer of its own: the website's, as a signed-in client sees it
        await open(page, '/about-us');
        const links = await page.locator('footer a').evaluateAll((all) =>
            all.map((a) => ({
                href: (a as HTMLAnchorElement).href,
                target: a.getAttribute('target'),
                name: (
                    a.getAttribute('aria-label') ??
                    a.querySelector('img')?.alt ??
                    a.textContent ??
                    ''
                ).trim(),
            })),
        );
        expect(links.length).toBeGreaterThan(20);

        for (const link of links) {
            expect(link.name, `${link.href} has no name`).not.toBe('');

            if (/^(mailto|tel):/.test(link.href)) {
                continue;
            }

            if (new URL(link.href).origin !== new URL(page.url()).origin) {
                expect(link.target, link.href).toBe('_blank');
                expect(link.href).toMatch(/^https:/);
                continue;
            }

            const reply = await page.request.get(link.href);
            expect(reply.status(), link.href).toBe(200);
        }

        for (const [name, host] of [
            ['Facebook', 'facebook.com'],
            ['Instagram', 'instagram.com'],
            ['LinkedIn', 'linkedin.com'],
            ['YouTube', 'youtube.com'],
        ]) {
            expect(links.find((l) => l.name.includes(name))?.href).toContain(
                host,
            );
        }
    });

    test('1.4.7 on a very tall screen the portal fills the screen', async ({
        page,
    }) => {
        await page.setViewportSize({ width: 1440, height: 3200 });
        await open(page, '/invoices');
        await expect
            .poll(() =>
                page.evaluate(() =>
                    Math.round(
                        innerHeight -
                            document
                                .querySelector(
                                    '.client-glass, .client-glass-dark',
                                )!
                                .getBoundingClientRect().bottom,
                    ),
                ),
            )
            .toBeLessThanOrEqual(1);
    });
});
