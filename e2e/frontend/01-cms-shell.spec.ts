import type { Page } from '@playwright/test';
import { as, expect, open, signIn, test } from './helpers';

test.use(as('admin'));

const sidebar = (page: Page) => page.locator('.cms-sidebar');
const toggle = (page: Page) =>
    page.getByRole('button', { name: 'Toggle sidebar' });
const PHONE = { width: 375, height: 667 };

const SECTIONS = [
    'overview',
    'people-structure',
    'production',
    'governance',
    'communication',
    'website',
    'operations-control',
    'intelligence',
];

test('1.3.1 every section has one card, and each card opens its own page', async ({
    page,
}) => {
    await open(page, '/admin');
    test.setTimeout(90_000);
    const cards = page.locator('main a[href*="/admin/sections/"]');
    const links = await cards.evaluateAll((all) =>
        all.map((a) => ({
            href: a.getAttribute('href') ?? '',
            name: a.querySelector('h2')?.textContent ?? '',
        })),
    );

    expect(links.map((l) => l.href.split('/').pop()).sort()).toEqual(
        [...SECTIONS].sort(),
    );

    for (const link of links) {
        await open(page, '/admin');
        await page.locator(`main a[href="${link.href}"]`).click();
        await expect(page).toHaveURL(new RegExp(`${link.href}$`));
        await expect(
            page.getByRole('heading', { level: 1, name: link.name }),
        ).toBeVisible();
    }
});

test('1.3.2 a section lists its modules; planned ones cannot be pressed', async ({
    page,
}) => {
    let planned = 0;

    for (const section of SECTIONS) {
        await open(page, `/admin/sections/${section}`);
        expect(await page.locator('main a').count()).toBeGreaterThan(0);

        for (const tile of await page
            .locator('main [aria-disabled="true"]')
            .all()) {
            planned++;
            await expect(tile.locator('a, button')).toHaveCount(0);
            expect(
                await tile.evaluate((el) =>
                    Number(getComputedStyle(el).opacity),
                ),
            ).toBeLessThan(0.8);
            await tile.click({ force: true });
            await expect(page).toHaveURL(new RegExp(`${section}$`));
        }
    }

    test.info().annotations.push({
        type: 'planned tiles',
        description: String(planned),
    });
});

for (const section of SECTIONS) {
    test(`1.3.3 every sidebar link of "${section}" opens its page and is marked`, async ({
        page,
    }) => {
        test.setTimeout(120_000);
        await open(page, `/admin/sections/${section}`);
        // the leads group starts closed
        const group = sidebar(page).getByRole('button', { name: 'Leads' });

        if (await group.count()) {
            await group.click();
        }

        const hrefs = await sidebar(page)
            .locator('nav a.cms-nav-link:not([target="_blank"])')
            .evaluateAll((all) => all.map((a) => a.getAttribute('href') ?? ''));
        const own = hrefs.filter((href) => href !== '/admin');
        expect(own.length).toBeGreaterThan(0);

        for (const href of own) {
            const link = sidebar(page).locator(`nav a[href="${href}"]`);
            await link.click();
            await expect(page).toHaveURL(
                (url) => url.pathname + url.search === href,
            );
            await expect(page.locator('main h1').first()).toBeAttached();
            await expect(link, `${href} is not marked`).toHaveClass(
                /is-active/,
            );
        }
    });
}

test('1.3.4 the sidebar folds away and back, and the choice is kept', async ({
    page,
}) => {
    await open(page, '/admin/invoices');
    const main = page.locator('main');
    const wide = (await main.boundingBox())!;
    await expect(sidebar(page)).toBeInViewport();

    await toggle(page).click();
    await expect(sidebar(page)).not.toBeInViewport();
    await expect
        .poll(async () => (await main.boundingBox())!.width)
        .toBeGreaterThan(wide.width + 200);

    await page.reload();
    await expect(page.locator('main h1')).toBeVisible();
    await expect(sidebar(page)).not.toBeInViewport();

    await toggle(page).click();
    await expect(sidebar(page)).toBeInViewport();
    await page.reload();
    await expect(page.locator('main h1')).toBeVisible();
    await expect(sidebar(page)).toBeInViewport();
});

test('1.3.5 the Leads group opens, and stays open on its own pages', async ({
    page,
}) => {
    await open(page, '/admin/sections/communication');
    const group = sidebar(page).getByRole('button', { name: 'Leads' });
    await expect(group).toHaveAttribute('aria-expanded', 'false');
    await group.click();
    await expect(group).toHaveAttribute('aria-expanded', 'true');
    await expect(
        sidebar(page).getByRole('link', { name: 'All Leads' }),
    ).toBeVisible();

    await page.reload();
    await expect(group).toHaveAttribute('aria-expanded', 'true');

    // closed by hand, it still opens on a page that belongs to it
    await group.click();
    await open(page, '/admin/leads');
    await expect(group).toHaveAttribute('aria-expanded', 'true');
    await expect(
        sidebar(page).getByRole('link', { name: 'All Leads' }),
    ).toHaveClass(/is-active/);
});

test.describe('phone menu', () => {
    test.use({ viewport: PHONE });

    test('1.3.6 it covers the page, and closes after a choice', async ({
        page,
    }) => {
        await open(page, '/admin/invoices');
        await expect(sidebar(page)).not.toBeInViewport();
        await toggle(page).click();
        await expect(sidebar(page)).toBeInViewport({ ratio: 0.95 });
        // the page under it cannot be pressed
        const under = await page.evaluate(
            () =>
                !!document
                    .elementFromPoint(innerWidth - 8, innerHeight / 2)
                    ?.closest('main'),
        );
        expect(under).toBe(false);

        await sidebar(page).getByRole('link', { name: 'Expenses' }).click();
        await expect(page).toHaveURL(/\/admin\/expenses$/);
        await expect(sidebar(page)).not.toBeInViewport();
        await expect(page.locator('main h1')).toBeVisible();
    });

    test('1.3.7 it closes by pressing outside and with Escape', async ({
        page,
    }) => {
        await open(page, '/admin/invoices');

        for (const close of [
            () => page.mouse.click(PHONE.width - 10, PHONE.height / 2),
            () => page.keyboard.press('Escape'),
        ]) {
            await toggle(page).click();
            await expect(sidebar(page)).toBeInViewport({ ratio: 0.95 });
            // wait for the opening movement, during which the button does nothing
            await page.waitForTimeout(700);
            await close();
            await expect(sidebar(page)).not.toBeInViewport();
            await expect(toggle(page)).toBeFocused();
        }
    });
});

test('1.3.8 turning a tablet with the menu open leaves no dark layer', async ({
    page,
}) => {
    await page.setViewportSize({ width: 820, height: 1180 });
    await open(page, '/admin/invoices');
    await toggle(page).click();
    await expect(sidebar(page)).toBeInViewport({ ratio: 0.95 });

    for (const size of [
        { width: 1180, height: 820 },
        { width: 820, height: 1180 },
    ]) {
        await page.setViewportSize(size);
        await expect
            .poll(() =>
                page.evaluate(
                    () =>
                        [
                            ...document.querySelectorAll('.fixed.inset-0.z-40'),
                        ].filter((el) => el.getClientRects().length).length,
                ),
            )
            .toBe(0);
        // the page can be pressed again
        expect(
            await page.evaluate(
                () =>
                    !!document
                        .elementFromPoint(innerWidth - 60, innerHeight / 2)
                        ?.closest('main'),
            ),
        ).toBe(true);
    }
});

for (const [name, list, detail] of [
    ['invoice', '/admin/invoices', /^\/admin\/invoices\/01/],
    ['lead', '/admin/leads', /^\/admin\/leads\/01/],
    ['employee', '/admin/employees', /^\/admin\/employees\/\d+/],
] as const) {
    test(`1.3.9 every breadcrumb on a deep page works (${name})`, async ({
        page,
    }) => {
        await open(page, list);

        if (name === 'lead') {
            // a lead opens in a panel, which leads to its page
            await page.locator('main tbody tr').first().click();
            await expect(
                page.locator('a[href^="/admin/leads/01"]'),
            ).toBeAttached();
        }

        const href = await page
            .locator('a')
            .evaluateAll(
                (all, pattern) =>
                    all
                        .map(
                            (a) =>
                                new URL((a as HTMLAnchorElement).href).pathname,
                        )
                        .find((path) => new RegExp(pattern).test(path)),
                detail.source,
            );
        expect(href, `no ${name} in the list`).toBeTruthy();
        await open(page, href!);
        const crumbs = page.locator('header a');
        const targets = await crumbs.evaluateAll((all) =>
            all.map((a) => a.getAttribute('href') ?? ''),
        );
        expect(targets.length).toBeGreaterThan(1);

        for (const target of targets) {
            await open(page, href!);
            await page.locator(`header a[href="${target}"]`).click();
            await expect(page).toHaveURL(new RegExp(`${target}$`));
            await expect(page.locator('main h1')).toBeAttached();
        }
    });
}

test('1.3.10 the top bar stays while a long page scrolls', async ({ page }) => {
    await open(page, '/admin/invoices');
    const bar = page.locator('header').first();
    const before = (await bar.boundingBox())!;
    await page.mouse.move(800, 500);
    await page.mouse.wheel(0, 1500);
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(1000);
    const after = (await bar.boundingBox())!;
    expect(Math.abs(after.y - before.y)).toBeLessThanOrEqual(16);

    // its buttons are on top of the content and can be pressed
    for (const button of [
        toggle(page),
        page.getByRole('button', { name: 'Notifications' }),
    ]) {
        await button.click({ trial: true });
    }

    await expect(page.locator('.cms-scroll-edge')).toBeAttached();
});

test('1.3.11 "Back to sections" opens the section cards', async ({ page }) => {
    await open(page, '/admin/invoices');
    await page.getByRole('link', { name: 'Back to sections' }).click();
    await expect(page).toHaveURL(/\/admin$/);
    await expect(
        page.locator('main a[href*="/admin/sections/"]').first(),
    ).toBeVisible();
});

test.describe('signing out', () => {
    // its own session: signing out ends it
    test.use({ storageState: { cookies: [], origins: [] } });

    test('1.3.12 after signing out, Back does not show the CMS', async ({
        page,
    }) => {
        await signIn(page, 'admin');
        await open(page, '/admin/invoices');
        await page.locator('.cms-account-trigger').click();
        await page.getByRole('button', { name: 'Sign Out' }).click();
        await expect(page).toHaveURL(/login/);
        await page.goBack();
        await page.waitForTimeout(1500);
        await expect(page.locator('.cms-sidebar')).toHaveCount(0);
        await expect(page.getByText('INV-2026-1001')).toHaveCount(0);
        await page.goto('/admin/invoices');
        await expect(page).toHaveURL(/login/);
    });
});
