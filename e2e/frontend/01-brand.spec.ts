import type { Area } from './helpers';
import { as, expect, open, test } from './helpers';

const PAGES: [Area | null, [string, RegExp][]][] = [
    [
        null,
        [
            ['/', /Opticore/],
            ['/login', /Sign in|Login|Log in/i],
        ],
    ],
    [
        'admin',
        [
            ['/admin/invoices', /^Invoices/],
            ['/admin/leads', /^Leads/],
        ],
    ],
    [
        'staff',
        [
            ['/staff', /^Staff home/],
            ['/staff/leave', /leave/i],
        ],
    ],
    [
        'client',
        [
            ['/dashboard', /Dashboard/],
            ['/invoices', /invoices/i],
        ],
    ],
];

for (const [area, pages] of PAGES) {
    test.describe(area ?? 'website', () => {
        if (area) {
            test.use(as(area));
        }

        test(`1.2.2 the tab shows the icon and names the page (${area ?? 'website'})`, async ({
            page,
        }) => {
            for (const [path, title] of pages) {
                await page.goto(path);
                await expect(page).toHaveTitle(title);
                await expect(page).toHaveTitle(/Opticore/);
                const icons = await page
                    .locator('link[rel~="icon"]')
                    .evaluateAll((all) =>
                        all.map((l) => (l as HTMLLinkElement).href),
                    );
                expect(icons.length, path).toBeGreaterThan(0);

                for (const icon of icons) {
                    const reply = await page.request.get(icon);
                    expect(reply.status(), icon).toBe(200);
                    expect(reply.headers()['content-type']).toMatch(/image/);
                }
            }
        });
    });
}

for (const [area, paths] of [
    [
        'admin',
        [
            '/admin/dashboard',
            '/admin/invoices',
            '/admin/leads',
            '/admin/expenses',
            '/admin/website-settings',
        ],
    ],
    [
        'staff',
        [
            '/staff/leave',
            '/staff/tasks',
            '/staff/payslips',
            '/staff/expenses',
            '/staff/meetings',
        ],
    ],
    [
        'client',
        [
            '/order-drafts',
            '/order-requests',
            '/quotations',
            '/invoices',
            '/projects',
        ],
    ],
] as const) {
    test.describe(area, () => {
        test.use(as(area));

        test(`1.2.3 five pages share one font and the same sizes (${area})`, async ({
            page,
        }) => {
            const titles = new Set<string>();

            for (const path of paths) {
                await open(page, path);
                await expect(page.locator('h1').first()).toBeVisible();
                await page.evaluate(() => document.fonts.ready);
                const found = await page.evaluate(() => {
                    const main =
                        document.querySelector('main') ?? document.body;
                    const others = [
                        ...main.querySelectorAll(
                            'h1, h2, h3, p, label, a, button, td, th, input',
                        ),
                    ]
                        .filter(
                            (el) =>
                                el.getClientRects().length &&
                                !/^"?SF Pro/.test(
                                    getComputedStyle(el).fontFamily,
                                ),
                        )
                        .map(
                            (el) =>
                                `${el.tagName} "${el.textContent?.trim().slice(0, 30)}" ${getComputedStyle(el).fontFamily.slice(0, 40)}`,
                        );
                    const h1 = getComputedStyle(document.querySelector('h1')!);

                    return {
                        others,
                        title: `${h1.fontSize} ${h1.fontWeight}`,
                        loaded: [...document.fonts].some(
                            (f) =>
                                /SF Pro/.test(f.family) &&
                                f.status === 'loaded',
                        ),
                    };
                });
                expect(found.others, path).toEqual([]);
                expect(found.loaded, path).toBe(true);
                titles.add(found.title);
            }

            expect([...titles]).toHaveLength(1);
        });
    });
}
