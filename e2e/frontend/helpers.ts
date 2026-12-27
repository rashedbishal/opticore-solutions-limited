import type { Page } from '@playwright/test';
import { existsSync, readFileSync } from 'node:fs';
import { test as base, expect } from '@playwright/test';

/**
 * Shared by the frontend tests (docs/frontend-redesign/testing/automated). They run on a local copy with the fake data
 * of e2e/audit/seed.php and demo.php; the three accounts below share AUDIT_PASSWORD (environment or .env).
 */
export type Area = 'admin' | 'staff' | 'client';

export const SITE = process.env.APP_URL || 'http://127.0.0.1:8000';

export const PASSWORD =
    process.env.AUDIT_PASSWORD ??
    (existsSync('.env')
        ? readFileSync('.env', 'utf8')
              .match(/^AUDIT_PASSWORD=(.*)$/m)?.[1]
              .replace(/^["']|["']$/g, '')
        : undefined);

const ACCOUNTS: Record<Area, { door: string; home: string; email: string }> = {
    admin: {
        door: '/admin/login',
        home: '/admin',
        email: 'audit-admin@example.test',
    },
    staff: {
        door: '/staff/login',
        home: '/staff',
        email: 'audit-staff@example.test',
    },
    client: {
        door: '/login',
        home: '/dashboard',
        email: 'audit-client@example.test',
    },
};

export const homeOf = (area: Area) => ACCOUNTS[area].home;

/** Signed-in sessions, written by sessions.setup.ts. */
export const session = (area: Area) => `e2e/frontend/.sessions/${area}.json`;

/** `test.use(as('admin'))`: the tests of this file or group are signed in. */
export const as = (area: Area) => ({ storageState: session(area) });

/** Fills in the sign-in form that is on the screen. */
export async function fillSignIn(page: Page, area: Area) {
    // the public pages also carry a newsletter form, so stay in the form with the password
    const form = page.locator('form', {
        has: page.locator('input[type=password]'),
    });
    await form.locator('input').first().fill(ACCOUNTS[area].email);
    await form.locator('input[type=password]').fill(PASSWORD ?? '');
    await form.locator('button[type=submit]').click();

    if (area === 'admin') {
        await page.getByRole('button', { name: 'Proceed' }).click();
    }

    await page.waitForURL((url) => !url.pathname.includes('login'));
}

export async function signIn(page: Page, area: Area) {
    await page.goto(ACCOUNTS[area].door);
    await fillSignIn(page, area);
}

/** Opens a page and waits until React has drawn it. */
export async function open(page: Page, path: string) {
    await page.goto(path);
    await expect(page.locator('h1, h2, main').first()).toBeAttached();
}

export const test = base.extend<{ local: void }>({
    // Nothing leaves this machine: no analytics, payment, map or social requests.
    local: [
        async ({ context }, use) => {
            await context.route(
                (url) =>
                    !/^(127\.0\.0\.1|localhost|192\.168\.)/.test(
                        url.hostname,
                    ) || url.pathname.startsWith('/_boost'),
                (route) => route.abort(),
            );
            await use();
        },
        { auto: true },
    ],
});

export { expect };
