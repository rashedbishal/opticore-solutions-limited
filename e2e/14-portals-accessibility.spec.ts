import type { Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

// UX-08 and UX-09 on the signed-in screens: the employee portal and the client
// portal, on a desktop and on a phone, with automatic accessibility checks, no
// sideways scrolling, and a keyboard walk-through. Needs two accounts:
//   STAFF_EMAIL / CLIENT_EMAIL, with PORTAL_PASSWORD for both.
const STAFF = process.env.STAFF_EMAIL;
const CLIENT = process.env.CLIENT_EMAIL;
const PASSWORD = process.env.PORTAL_PASSWORD;

const STAFF_PAGES = [
    '/staff',
    '/staff/attendance',
    '/staff/leave',
    '/staff/tasks',
    '/staff/chat',
    '/staff/alerts',
    '/staff/payslips',
    '/staff/profile',
    '/staff/documents',
    '/staff/meetings',
    '/staff/evaluations',
    '/staff/announcements',
    '/staff/rooms',
    '/staff/expenses',
    '/staff/org-chart',
    '/staff/call-check',
];
const CLIENT_PAGES = [
    '/order-drafts',
    '/order-requests',
    '/quotations',
    '/invoices',
    '/projects',
    '/meetings',
    '/profile',
];

async function signIn(
    page: Page,
    url: string,
    selectorEmail: string,
    email: string,
) {
    await page.goto(url);
    await page.fill(selectorEmail, email);
    await page.fill('input[type=password]', PASSWORD as string);
    await page.click('button[type=submit]');
    // Signing in hashes the password, which takes a moment.
    await page.waitForURL((u) => !u.pathname.includes('login'), {
        timeout: 30000,
    });
    await page.waitForLoadState('networkidle');
}

async function check(page: Page, path: string) {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    expect(page.url(), `${path} sent us elsewhere`).toContain(
        path.split('?')[0],
    );

    const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze();
    expect(
        results.violations,
        results.violations
            .map(
                (v) =>
                    `[${v.impact}] ${v.id}: ${v.help} (${v.nodes.length}) e.g. ${v.nodes[0]?.target?.join(' ')}`,
            )
            .join('\n'),
    ).toEqual([]);
}

async function noSidewaysScroll(page: Page, path: string) {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    const overflow = await page.evaluate(
        () =>
            document.documentElement.scrollWidth -
            document.documentElement.clientWidth,
    );
    expect(overflow, `${path} scrolls sideways`).toBeLessThanOrEqual(1);
}

async function tabbing(page: Page, path: string) {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    const hidden: string[] = [];
    let stops = 0;

    for (let i = 0; i < 15; i++) {
        await page.keyboard.press('Tab');
        const stop = await page.evaluate(() => {
            const el = document.activeElement as HTMLElement | null;

            if (!el || el === document.body) {
                return null;
            }

            const style = getComputedStyle(el);
            const shown =
                (style.outlineStyle !== 'none' &&
                    parseFloat(style.outlineWidth) > 0) ||
                style.boxShadow !== 'none' ||
                el.matches(':focus-visible');

            return {
                shown,
                label: `${el.tagName.toLowerCase()} ${(el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 30)}`,
            };
        });

        if (stop) {
            stops++;

            if (!stop.shown) {
                hidden.push(stop.label);
            }
        }
    }

    expect(stops, `${path}: Tab reached nothing`).toBeGreaterThan(2);
    expect(hidden, `${path}: stops with no visible focus`).toEqual([]);
}

for (const [name, email, loginUrl, selector, pages] of [
    ['employee portal', STAFF, '/staff/login', '#email', STAFF_PAGES],
    ['client portal', CLIENT, '/login', 'input[name=email]', CLIENT_PAGES],
] as const) {
    test.describe(name, () => {
        test.skip(
            !email || !PASSWORD,
            'Set STAFF_EMAIL, CLIENT_EMAIL and PORTAL_PASSWORD.',
        );
        // One shared sign-in; run in order with --workers=1, and keep going after a failure.
        test.describe.configure({ mode: 'default' });

        let page: Page;

        test.beforeAll(async ({ browser, baseURL }) => {
            page = await (await browser.newContext({ baseURL })).newPage();
            await signIn(page, loginUrl, selector, email as string);
        });

        for (const path of pages) {
            test(`${path}: no automatic accessibility violations`, async () => {
                await page.setViewportSize({ width: 1280, height: 800 });
                await check(page, path);
            });
            test(`${path}: fits a phone screen`, async () => {
                await page.setViewportSize({ width: 375, height: 812 });
                await noSidewaysScroll(page, path);
                await check(page, path);
            });
            test(`${path}: can be walked through with the keyboard`, async () => {
                await page.setViewportSize({ width: 1280, height: 800 });
                await tabbing(page, path);
            });
        }
    });
}
