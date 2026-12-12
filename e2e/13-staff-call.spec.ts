import type { Browser, Page } from '@playwright/test';
import { chromium, expect, test } from '@playwright/test';

// Real calls between staff browsers on one machine (INT-04): fake microphones and
// cameras, the real Reverb server, and real WebRTC connections. Needs staff
// accounts and live sockets, so it skips unless they are provided:
//   CALL_A_EMAIL, CALL_B_EMAIL, CALL_C_EMAIL, CALL_PASSWORD
// plus a group chat named "Call group" holding all three (A leads it).
const A = process.env.CALL_A_EMAIL;
const B = process.env.CALL_B_EMAIL;
const C = process.env.CALL_C_EMAIL;
const PASSWORD = process.env.CALL_PASSWORD;
const B_NAME = process.env.CALL_B_NAME ?? 'Bob Callee';

test.skip(
    !A || !B || !PASSWORD,
    'Set CALL_A_EMAIL, CALL_B_EMAIL and CALL_PASSWORD.',
);

const ARGS = [
    '--use-fake-device-for-media-stream',
    '--use-fake-ui-for-media-stream',
];

async function person(
    browser: Browser,
    baseURL: string | undefined,
    name: string,
    email: string,
): Promise<Page> {
    const context = await browser.newContext({
        baseURL,
        permissions: ['microphone', 'camera'],
    });
    const page = await context.newPage();

    // What went wrong shows up in the failure output.
    page.on('pageerror', (e) =>
        console.log(`${name} pageerror:`, e.message.slice(0, 300)),
    );

    await page.goto('/staff/login');
    await page.fill('#email', email);
    await page.fill('#password', PASSWORD as string);
    await page.click('button[type=submit]');
    await page.waitForURL(/\/staff(?!\/login)/);

    return page;
}

const dialog = (page: Page) => page.getByRole('dialog', { name: 'Call' });

test('two staff members can have a voice call and end it', async ({
    baseURL,
}) => {
    test.setTimeout(120000);
    const browser = await chromium.launch({ args: ARGS });
    const a = await person(browser, baseURL, 'A', A as string);
    const b = await person(browser, baseURL, 'B', B as string);

    await b.goto('/staff/chat');
    await a.goto('/staff/chat');
    const picker = a.locator('select:has(option:text("Message a colleague"))');
    await picker.selectOption(
        (await a
            .locator('option', { hasText: B_NAME })
            .first()
            .getAttribute('value')) as string,
    );
    await a.getByRole('button', { name: 'Voice call' }).click();

    await expect(dialog(b)).toContainText('is calling', { timeout: 20000 });
    await b.getByRole('button', { name: 'Answer' }).click();

    // "In a call (2 people)" only appears once the other side's sound arrived.
    await expect(dialog(a)).toContainText('In a call (2 people)', {
        timeout: 30000,
    });
    await expect(dialog(b)).toContainText('In a call (2 people)', {
        timeout: 30000,
    });

    await dialog(a).getByRole('button', { name: 'End' }).click();
    await expect(dialog(b)).toBeHidden({ timeout: 20000 });
    await browser.close();
});

test('a video call connects and offers screen sharing', async ({ baseURL }) => {
    test.setTimeout(120000);
    const browser = await chromium.launch({
        args: [...ARGS, '--auto-select-desktop-capture-source=Entire screen'],
    });
    const a = await person(browser, baseURL, 'A', A as string);
    const b = await person(browser, baseURL, 'B', B as string);

    await b.goto('/staff/chat');
    await a.goto('/staff/chat');
    const picker = a.locator('select:has(option:text("Message a colleague"))');
    await picker.selectOption(
        (await a
            .locator('option', { hasText: B_NAME })
            .first()
            .getAttribute('value')) as string,
    );
    await a.getByRole('button', { name: 'Video call' }).click();

    await expect(dialog(b)).toContainText('is calling', { timeout: 20000 });
    await b.getByRole('button', { name: 'Answer' }).click();
    await expect(dialog(a)).toContainText('In a call (2 people)', {
        timeout: 30000,
    });
    await expect(dialog(b)).toContainText('In a call (2 people)', {
        timeout: 30000,
    });

    // Sharing the screen swaps the picture; stopping it brings the camera back.
    await dialog(a).getByRole('button', { name: 'Share screen' }).click();
    await expect(
        dialog(a).getByRole('button', { name: 'Stop sharing' }),
    ).toBeVisible({ timeout: 15000 });
    await dialog(a).getByRole('button', { name: 'Stop sharing' }).click();
    await expect(
        dialog(a).getByRole('button', { name: 'Share screen' }),
    ).toBeVisible();

    await dialog(b).getByRole('button', { name: 'End' }).click();
    await expect(dialog(a)).toBeHidden({ timeout: 20000 });
    await browser.close();
});

test('a group of three can all talk, and one leaving does not end it for the others', async ({
    baseURL,
}) => {
    test.skip(!C, 'Set CALL_C_EMAIL for the group call.');
    test.setTimeout(150000);
    const browser = await chromium.launch({ args: ARGS });
    const a = await person(browser, baseURL, 'A', A as string);
    const b = await person(browser, baseURL, 'B', B as string);
    const c = await person(browser, baseURL, 'C', C as string);

    for (const page of [b, c]) {
        await page.goto('/staff/chat');
    }

    await a.goto('/staff/chat');
    await a
        .getByRole('link', { name: /Call group/ })
        .first()
        .click();
    await a.getByRole('button', { name: 'Voice call' }).click();

    for (const page of [b, c]) {
        await expect(dialog(page)).toContainText('is calling', {
            timeout: 20000,
        });
        await page.getByRole('button', { name: 'Answer' }).click();
    }

    for (const page of [a, b, c]) {
        await expect(dialog(page)).toContainText('In a call (3 people)', {
            timeout: 45000,
        });
    }

    // C hangs up: A and B are still together.
    await dialog(c).getByRole('button', { name: 'End' }).click();
    await expect(dialog(a)).toContainText('In a call (2 people)', {
        timeout: 20000,
    });
    await expect(dialog(b)).toContainText('In a call (2 people)', {
        timeout: 20000,
    });

    await dialog(a).getByRole('button', { name: 'End' }).click();
    await expect(dialog(b)).toBeHidden({ timeout: 20000 });
    await browser.close();
});
