import { as, expect, fillSignIn, open, test } from './helpers';

test.describe('in the CMS', () => {
    test.use(as('admin'));

    test('1.5.1 a new page starts at the top', async ({ page }) => {
        await open(page, '/admin/invoices');
        await page.evaluate(() => scrollTo(0, 1500));
        await page
            .locator('.cms-sidebar')
            .getByRole('link', { name: 'Expenses' })
            .click();
        await expect(page).toHaveURL(/\/admin\/expenses$/);
        await expect(page.locator('main h1')).toBeInViewport();
        await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
    });

    for (const start of ['/admin/faqs', '/admin/sections/governance']) {
        test(`1.5.10 the side panel and the header stay while pages change (${start})`, async ({
            page,
        }) => {
            await open(page, start);
            const links = page.locator('.cms-sidebar a:not([target])');
            const paths = await links.evaluateAll((all) =>
                [
                    ...new Set(all.map((a) => a.getAttribute('href') ?? '')),
                ].filter((h) => h.startsWith('/') && h !== '/admin'),
            );
            expect(paths.length).toBeGreaterThan(5);
            // a mark on the elements themselves: it is gone when they are built again
            await page.evaluate(() => {
                for (const s of [
                    '.cms-sidebar',
                    'header',
                    '.cms-glass-layer',
                ]) {
                    document.querySelector(s)?.setAttribute('data-kept', '');
                }
            });

            for (const path of paths) {
                await page.locator(`.cms-sidebar a[href="${path}"]`).click();
                await expect(page).toHaveURL(new RegExp(`${path}(\\?|$)`));
                await expect(page.locator('[data-kept]'), path).toHaveCount(3);
            }
        });
    }

    test('1.5.11 a slow page veils only the page part; the panel still folds away', async ({
        page,
    }) => {
        await open(page, '/admin/portfolios');
        await page.route('**/admin/blogs', async (route) => {
            await new Promise((r) => setTimeout(r, 2500));
            await route.continue();
        });
        await page
            .locator('.cms-sidebar')
            .getByRole('link', { name: 'Blogs' })
            .click({ noWaitAfter: true });
        const veil = page.locator('.cms-spinner-veil');
        await expect(veil).toHaveAttribute('data-shown', 'true');
        const at = (await veil.boundingBox())!;
        const side = (await page.locator('.cms-sidebar').boundingBox())!;
        const head = (await page.locator('header').boundingBox())!;
        expect(at.x).toBeGreaterThanOrEqual(side.x + side.width - 1);
        expect(at.y).toBeGreaterThanOrEqual(head.y + head.height - 1);
        await expect(page).toHaveURL(/\/admin\/blogs$/);
        await expect(veil).toHaveAttribute('data-shown', 'false');

        // going back to the sections takes the panel away: it folds into its button, it does not vanish
        const shapes = page.evaluate(
            () =>
                new Promise<number>((done) => {
                    const seen = new Set<string>();
                    const start = performance.now();
                    const look = () => {
                        seen.add(
                            getComputedStyle(
                                document.querySelector('.cms-sidebar')!,
                            ).clipPath,
                        );

                        if (performance.now() - start < 3000) {
                            requestAnimationFrame(look);
                        } else {
                            done(seen.size);
                        }
                    };
                    look();
                }),
        );
        await page
            .locator('.cms-sidebar')
            .getByRole('link', { name: 'Back to sections' })
            .click();
        expect(await shapes).toBeGreaterThan(8);
    });

    test('1.5.2 Back returns to the same place with the same filter', async ({
        page,
    }) => {
        await open(page, '/admin/invoices');
        await page
            .getByRole('navigation', { name: 'Filter' })
            .getByRole('link', { name: 'Paid', exact: true })
            .click();
        await expect(page).toHaveURL(/\?/);
        const filtered = page.url();
        const rows = page.getByRole('link', { name: /^INV-/ });
        const last = rows.last();
        await last.scrollIntoViewIfNeeded();
        // the place is remembered a moment after the scrolling stops
        await page.waitForTimeout(400);
        const before = await page.evaluate(() => scrollY);
        expect(before).toBeGreaterThan(200);
        await last.click();
        await expect(page).toHaveURL(/\/admin\/invoices\/01/);
        await expect(page.locator('main h1')).toBeInViewport();
        // Inertia notes the place 100 ms after the last scroll. Going back sooner than that, which no person can, would
        // write the new page's place over the list's.
        await page.waitForTimeout(400);
        await page.goBack();
        await expect(page).toHaveURL(filtered);
        await expect(rows.first()).toBeAttached();
        await expect
            .poll(async () =>
                Math.abs((await page.evaluate(() => scrollY)) - before),
            )
            .toBeLessThan(60);
    });

    test('1.5.3 the address of a filtered list opens the same list', async ({
        page,
        context,
    }) => {
        await open(page, '/admin/invoices');
        await page
            .getByRole('navigation', { name: 'Filter' })
            .getByRole('link', { name: 'Paid', exact: true })
            .click();
        await expect(page).toHaveURL(/\?/);
        const names = (p = page) =>
            p.getByRole('link', { name: /^INV-/ }).allTextContents();
        await expect
            .poll(async () => (await names()).length)
            .toBeGreaterThan(0);
        const other = await context.newPage();
        await other.goto(page.url());
        await expect(other.locator('main h1')).toBeVisible();
        expect(await names(other)).toEqual(await names());
    });

    test('1.5.7 three pages pressed quickly: only the last is shown', async ({
        page,
    }) => {
        await open(page, '/admin/invoices');
        // the first answer is the slowest, so it would arrive last
        await page.route('**/admin/expenses', async (route) => {
            await new Promise((r) => setTimeout(r, 1500));
            await route.continue().catch(() => {});
        });
        const side = page.locator('.cms-sidebar nav');
        // as fast as a hand can, before the loading sign covers the page
        await side.evaluate(async (nav) => {
            for (const name of ['Expenses', 'Accounting', 'Website payments']) {
                [...nav.querySelectorAll('a')]
                    .find((a) => a.textContent?.trim() === name)!
                    .click();
                await new Promise((r) => setTimeout(r, 60));
            }
        });
        const target = await side
            .getByRole('link', { name: 'Website payments' })
            .getAttribute('href');
        await expect(page).toHaveURL(new RegExp(`${target}$`));
        const heading = await page.locator('main h1').first().textContent();
        await page.waitForTimeout(2500);
        await expect(page).toHaveURL(new RegExp(`${target}$`));
        await expect(page.locator('main h1').first()).toHaveText(heading!);
    });

    test('1.5.8 on a slow connection the loading sign shows and nothing is sent twice', async ({
        page,
    }) => {
        await open(page, '/admin/website-settings');
        let sent = 0;
        await page.route('**/*', async (route) => {
            const request = route.request();

            if (
                request.method() !== 'GET' &&
                !request.url().endsWith('/broadcasting/auth')
            ) {
                // counted, never saved
                sent++;
                await new Promise((r) => setTimeout(r, 1500));

                return route.abort();
            }

            if (request.headers()['x-inertia']) {
                await new Promise((r) => setTimeout(r, 1500));
            }

            return route.fallback();
        });
        const veil = page.locator('.cms-spinner-veil').first();
        const save = page
            .locator('main')
            .getByRole('button', { name: /^save/i })
            .first();
        await save.scrollIntoViewIfNeeded();
        const box = (await save.boundingBox())!;
        const at = [box.x + box.width / 2, box.y + box.height / 2] as const;

        for (let i = 0; i < 3; i++) {
            await page.mouse.click(...at);
            await page.waitForTimeout(120);
        }

        await page.waitForTimeout(300);
        await page.mouse.click(...at);
        await page.waitForTimeout(300);
        expect(sent).toBe(1);

        await page.waitForTimeout(1500);
        await page
            .locator('.cms-sidebar')
            .getByRole('link', { name: 'Blogs' })
            .click();
        await expect(veil).toHaveAttribute('data-shown', 'true');
        await expect(page).toHaveURL(/\/admin\/blogs$/);
        await expect(veil).toHaveAttribute('data-shown', 'false');
    });

    test('1.5.9 Ctrl and the middle button open a new tab', async ({
        page,
        context,
    }) => {
        await open(page, '/admin/invoices');
        const link = page
            .locator('.cms-sidebar')
            .getByRole('link', { name: 'Expenses' });

        for (const how of [
            { modifiers: ['Control' as const] },
            { button: 'middle' as const },
        ]) {
            const [tab] = await Promise.all([
                context.waitForEvent('page'),
                link.click(how),
            ]);
            await expect(tab).toHaveURL(/\/admin\/expenses$/);
            await expect(page).toHaveURL(/\/admin\/invoices$/);
            await tab.close();
        }
    });
});

for (const [area, paths] of [
    [
        'admin',
        ['/admin', '/admin/dashboard', '/admin/leads', '/admin/projects'],
    ],
    ['staff', ['/staff', '/staff/tasks', '/staff/attendance', '/staff/chat']],
    ['client', ['/dashboard', '/invoices', '/projects', '/profile']],
] as const) {
    test.describe(area, () => {
        test.use(as(area));

        test(`1.5.4 the main pages reload without an error or a jump (${area})`, async ({
            page,
        }) => {
            test.setTimeout(90_000);
            const errors: string[] = [];
            page.on('pageerror', (e) => errors.push(e.message));

            for (const path of paths) {
                await open(page, path);
                const heading = page.locator('h1').first();
                const text = await heading.textContent();
                const main = page.locator('main').first();
                await page.waitForTimeout(900);
                const before = (await main.boundingBox())!;
                await page.reload();
                await expect(heading).toHaveText(text!);
                // the frame is in its place as soon as the page is drawn
                const first = (await main.boundingBox())!;
                expect(Math.abs(first.x - before.x), path).toBeLessThan(2);
                expect(Math.abs(first.width - before.width), path).toBeLessThan(
                    2,
                );
            }

            expect(errors).toEqual([]);
        });
    });
}

test('1.5.5 signed out: sign in, then reach the page that was asked for', async ({
    page,
}) => {
    // F-008, a backend fault (BUG-053): the CMS always opens the sections. When this test "unexpectedly passes", it was
    // mended: take this line away.
    test.fail();
    await page.goto('/admin/expenses');
    await expect(page).toHaveURL(/\/admin\/login$/);
    await fillSignIn(page, 'admin');
    await expect(page).toHaveURL(/\/admin\/expenses$/);
});

test.describe('without permission', () => {
    test.use(as('staff'));

    test('1.5.6 a page the role may not see says so and leads back', async ({
        page,
    }) => {
        await page.goto('/admin/invoices');
        await expect(
            page.getByRole('heading', { name: 'Access denied' }),
        ).toBeVisible();
        await expect(page.getByText('INV-')).toHaveCount(0);
        await page.getByRole('link', { name: 'Back to the CMS' }).click();
        await expect(page).toHaveURL(/\/(admin|staff)$/);
        await expect(page).not.toHaveTitle(/403/);
    });
});
