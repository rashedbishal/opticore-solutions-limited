import type { Locator, Page } from '@playwright/test';
import { as, expect, open, test } from './helpers';

/**
 * 2.5 Dialogs, panels and notices (docs/frontend-redesign/testing/automated/02-components-and-interactions.md).
 * The FAQs these tests delete are their own: each test adds one, hidden from the public site, and removes it again.
 */
test.use(as('admin'));

const PHONE_SIDEWAYS = { width: 844, height: 390 };

/** A FAQ of this test's own, hidden from the public FAQ page. Sort 0 puts it first in the list. */
async function addFaq(page: Page, question: string) {
    await open(page, '/admin/faqs');
    await page.getByRole('button', { name: 'Add FAQ' }).click();
    const form = page.getByRole('dialog', { name: 'Add FAQ' });
    await form.getByLabel('Question').fill(question);
    await form.getByLabel('Answer').fill('Made by an automated test.');
    await form.getByLabel('Sort Order').fill('0');
    await form.getByLabel('Active (visible on FAQ page)').uncheck();
    await form.getByRole('button', { name: 'Save FAQ' }).click();
    await expect(form).toBeHidden();

    return faqRow(page, question);
}

const faqRow = (page: Page, question: string) =>
    page.locator('main tbody tr', { hasText: question });

/** Removes a FAQ of this file's own, if it is still there. */
async function removeFaq(page: Page, question: string) {
    await open(page, '/admin/faqs');
    const row = faqRow(page, question);

    if ((await row.count()) === 0) {
        return;
    }

    await row.getByRole('button', { name: 'Delete' }).click();
    await page
        .getByRole('dialog', { name: 'Confirm deletion' })
        .getByRole('button', { name: 'Delete' })
        .click();
    await expect(row).toHaveCount(0);
}

const stamp = () => `Ch2 dialog test ${Date.now()}`;

/** The dialogs a person meets most: a form, a question before deleting, and a form of another kind. */
const DIALOGS: {
    name: string;
    path: string;
    /** opens it and returns the button that opened it */
    opener: (page: Page) => Locator;
    dialog: string;
    /** the button inside that closes it without doing anything */
    close: string;
}[] = [
    {
        name: 'FAQ form',
        path: '/admin/faqs',
        opener: (page) => page.getByRole('button', { name: 'Add FAQ' }),
        dialog: 'Add FAQ',
        close: 'Close',
    },
    {
        name: 'delete question',
        path: '/admin/faqs',
        opener: (page) =>
            page
                .locator('main tbody tr')
                .first()
                .getByRole('button', { name: 'Delete' }),
        dialog: 'Confirm deletion',
        close: 'Cancel',
    },
    {
        name: 'lead status form',
        path: '/admin/lead-settings/statuses',
        opener: (page) => page.getByRole('button', { name: 'Add Status' }),
        dialog: 'Add status',
        close: 'Close',
    },
];

/** Nothing on these pages may be changed while the dialogs are opened and closed. */
async function blockChanges(page: Page) {
    const sent: string[] = [];
    await page.route('**/admin/**', (route) => {
        const request = route.request();

        if (request.method() === 'GET') {
            return route.continue();
        }

        sent.push(`${request.method()} ${request.url()}`);

        return route.abort();
    });

    return sent;
}

async function openDialog(page: Page, item: (typeof DIALOGS)[number]) {
    const opener = item.opener(page);
    await opener.focus();
    await opener.click();
    const dialog = page.getByRole('dialog', { name: item.dialog });
    await expect(dialog).toBeVisible();
    // the way in takes 0.28 s
    await page.waitForTimeout(400);

    return { opener, dialog };
}

for (const item of DIALOGS) {
    test(`2.5.1 the page behind the ${item.name} dims and blurs; the dialog is solid`, async ({
        page,
    }) => {
        await blockChanges(page);
        await open(page, item.path);
        const { dialog } = await openDialog(page, item);

        const look = await dialog.evaluate((pane) => {
            const alpha = (colour: string) => {
                const parts = colour.match(/[\d.]+/g)?.map(Number) ?? [];

                return parts.length > 3 ? parts[3] : parts.length ? 1 : 0;
            };
            const blur = (filter: string) =>
                Number(filter.match(/blur\(([\d.]+)px\)/)?.[1] ?? 0);
            const backdrop = pane.previousElementSibling as HTMLElement;
            const behind = getComputedStyle(backdrop);
            const own = getComputedStyle(pane);
            // what is found at the sidebar and the top bar, under the dialog's layer
            const covered = [
                [40, 300],
                [innerWidth - 40, 30],
            ].map(([x, y]) => {
                const hit = document.elementFromPoint(x, y);

                return !hit?.closest('.cms-sidebar, header');
            });

            return {
                dim: alpha(behind.backgroundColor),
                blur: blur(
                    behind.backdropFilter ||
                        behind.getPropertyValue('-webkit-backdrop-filter'),
                ),
                paneAlpha: alpha(own.backgroundColor),
                paneFill: own.backgroundImage !== 'none',
                paneBlur: blur(own.backdropFilter),
                covered,
            };
        });

        expect(look.dim, 'the page behind is not dimmed').toBeGreaterThan(0.2);
        expect(look.blur, 'the page behind is not blurred').toBeGreaterThan(4);
        expect(
            look.covered,
            'the sidebar or top bar is not under the dim layer',
        ).toEqual([true, true]);
        // solid enough to read: nearly opaque, or frosted glass of its own over the blurred page
        expect(
            look.paneAlpha >= 0.85 ||
                ((look.paneAlpha >= 0.4 || look.paneFill) &&
                    look.paneBlur >= 10),
            `the dialog is too clear to read (${JSON.stringify(look)})`,
        ).toBe(true);
    });

    test(`2.5.2 the ${item.name} closes with Escape, by pressing outside and with its button`, async ({
        page,
    }) => {
        const sent = await blockChanges(page);
        await open(page, item.path);
        const ways: [string, (dialog: Locator) => Promise<void>][] = [
            ['Escape', async () => page.keyboard.press('Escape')],
            ['outside', async () => page.mouse.click(12, 12)],
            [
                item.close,
                async (dialog) =>
                    dialog.getByRole('button', { name: item.close }).click(),
            ],
        ];

        for (const [way, close] of ways) {
            const { dialog } = await openDialog(page, item);
            await close(dialog);
            await expect(dialog, `${way} did not close it`).toBeHidden();
        }

        expect(sent, 'closing it sent a change').toEqual([]);
    });

    test(`2.5.3 Tab and Shift+Tab stay inside the ${item.name}`, async ({
        page,
    }) => {
        await blockChanges(page);
        await open(page, item.path);
        const { dialog } = await openDialog(page, item);
        const stops = await dialog
            .locator(
                'a[href], button:not(:disabled), input:not(:disabled):not([type="hidden"]), select:not(:disabled), textarea:not(:disabled)',
            )
            .count();
        expect(stops).toBeGreaterThan(0);

        for (const key of ['Tab', 'Shift+Tab']) {
            // round the dialog and further
            for (let press = 0; press < stops + 3; press++) {
                await page.keyboard.press(key);
                expect(
                    await page.evaluate(
                        () =>
                            !!document.activeElement?.closest(
                                '[role="dialog"]',
                            ),
                    ),
                    `${key} number ${press + 1} left the dialog`,
                ).toBe(true);
            }
        }
    });

    test(`2.5.4 closing the ${item.name} gives the focus back to its button`, async ({
        page,
    }) => {
        await blockChanges(page);
        await open(page, item.path);

        for (const way of ['Escape', 'button', 'outside']) {
            const { opener, dialog } = await openDialog(page, item);

            if (way === 'Escape') {
                await page.keyboard.press('Escape');
            } else if (way === 'button') {
                await dialog.getByRole('button', { name: item.close }).click();
            } else {
                await page.mouse.click(12, 12);
            }

            await expect(dialog).toBeHidden();
            await expect(opener, `not focused after ${way}`).toBeFocused();
        }
    });
}

test('2.5.5 Escape closes only the top dialog of two', async ({ page }) => {
    await open(page, '/admin/faqs');
    await page.getByRole('button', { name: 'Add FAQ' }).click();
    const form = page.getByRole('dialog', { name: 'Add FAQ' });
    // saved empty, the server's answer opens a second dialog over the form
    await form.getByRole('button', { name: 'Save FAQ' }).click();
    const problems = page.getByRole('dialog', { name: 'Validation failed' });
    await expect(problems).toBeVisible();
    await expect(problems).toContainText('question');
    await page.waitForTimeout(400);

    // the top one is the one in front
    const front = await problems.evaluate((top) => {
        const box = top.getBoundingClientRect();
        const hit = document.elementFromPoint(
            box.left + box.width / 2,
            box.top + 20,
        );

        return top.contains(hit);
    });
    expect(front, 'the second dialog is behind the first').toBe(true);

    await page.keyboard.press('Escape');
    await expect(problems).toBeHidden();
    await expect(form).toBeVisible();
    // the form takes the keys again once the top one has gone
    await page.waitForTimeout(300);
    await page.keyboard.press('Escape');
    await expect(form).toBeHidden();
});

test.describe('a phone on its side', () => {
    test.use({ viewport: PHONE_SIDEWAYS });

    for (const [path, opener, name, last] of [
        ['/admin/faqs', 'Add FAQ', 'Add FAQ', 'Save FAQ'],
        [
            '/admin/lead-settings/statuses',
            'Add Status',
            'Add status',
            'Save Status',
        ],
    ] as const) {
        test(`2.5.6 the long "${name}" dialog scrolls and its last button can be reached`, async ({
            page,
        }) => {
            await blockChanges(page);
            await open(page, path);
            await page.getByRole('button', { name: opener }).click();
            const dialog = page.getByRole('dialog', { name });
            await expect(dialog).toBeVisible();
            await page.waitForTimeout(400);

            const box = (await dialog.boundingBox())!;
            expect(box.y).toBeGreaterThanOrEqual(0);
            expect(box.y + box.height).toBeLessThanOrEqual(
                PHONE_SIDEWAYS.height + 1,
            );

            const button = dialog.getByRole('button', {
                name: last,
                exact: true,
            });
            await page.mouse.move(
                box.x + box.width / 2,
                box.y + box.height / 2,
            );
            await page.mouse.wheel(0, 2000);
            await expect(button).toBeInViewport({ ratio: 1 });
            // nothing lies over it
            await button.click({ trial: true });
        });
    }
});

test('2.5.7 deleting and answering Cancel deletes nothing', async ({
    page,
}) => {
    const question = stamp();

    try {
        const row = await addFaq(page, question);
        await expect(row).toHaveCount(1);
        await row.getByRole('button', { name: 'Delete' }).click();
        const ask = page.getByRole('dialog', { name: 'Confirm deletion' });
        await expect(ask).toContainText(question);
        await ask.getByRole('button', { name: 'Cancel' }).click();
        await expect(ask).toBeHidden();
        await expect(row).toHaveCount(1);

        await page.reload();
        await expect(faqRow(page, question)).toHaveCount(1);
    } finally {
        await removeFaq(page, question);
    }
});

/** List pages with a delete button in every row (the audit script e2e/audit/deletes.mjs goes through all pages). */
const DELETE_PAGES = [
    '/admin/faqs',
    '/admin/brands',
    '/admin/testimonials',
    '/admin/categories',
    '/admin/blogs',
    '/admin/job-listings',
    '/admin/lead-settings/statuses',
    '/admin/users',
];

test('2.5.9 every delete button asks first and names the item; nothing is sent before the yes', async ({
    page,
}) => {
    test.setTimeout(120_000);
    const sent = await blockChanges(page);

    for (const path of DELETE_PAGES) {
        await open(page, path);
        // (a delete that cannot be done is switched off, with the reason as its tooltip)
        const button = page
            .locator('main button[aria-label^="Delete"]:not(:disabled)')
            .first();
        await expect(button, `${path} has no delete button`).toBeVisible();
        await button.click();
        const ask = page.getByRole('dialog').last();
        await expect(ask, `${path} deletes without asking`).toBeVisible();
        const question = (await ask.innerText()).replace(/\s+/g, ' ');
        // in the title (Delete “x”?) or in the line under it (Delete the "x" status?)
        const named = question.match(/[“"](.+?)[”"]/)?.[1]?.trim();
        expect(named, `${path}: the question names nothing`).toBeTruthy();
        // the item the button belongs to: the nearest box round it with no other delete button
        const own = await button.evaluate((el, name) => {
            for (
                let box = el.parentElement;
                box && box.tagName !== 'MAIN';
                box = box.parentElement
            ) {
                if (
                    box.querySelectorAll('button[aria-label^="Delete"]')
                        .length > 1
                ) {
                    return false;
                }

                if (
                    (box as HTMLElement).innerText
                        .replace(/\s+/g, ' ')
                        .includes(name)
                ) {
                    return true;
                }
            }

            return false;
        }, named!);
        expect(own, `${path}: "${named}" is not the name of this item`).toBe(
            true,
        );
        expect(sent, `${path} sent before the yes`).toEqual([]);
        await page.keyboard.press('Escape');
        await expect(ask).toBeHidden();
    }

    expect(sent).toEqual([]);
});

/** The colour of a notice's icon: green or red. */
const tone = (notice: Locator) =>
    notice
        .locator('svg')
        .first()
        .evaluate((icon) => {
            const colour = getComputedStyle(icon).color;
            const parts = (colour.match(/[\d.]+/g) ?? []).map(Number);

            // Tailwind 4 gives oklch(lightness chroma hue)
            if (colour.startsWith('oklch')) {
                const hue = parts[2];

                return hue > 120 && hue < 180
                    ? 'green'
                    : hue < 40 || hue > 340
                      ? 'red'
                      : colour;
            }

            const [r, g, b] = parts;

            return g > r && g > b ? 'green' : r > g && r > b ? 'red' : colour;
        });

/** At the top right: under the top bar, against the right edge of the screen. */
async function atTopRight(page: Page, notice: Locator) {
    const box = (await notice.boundingBox())!;
    const width = page.viewportSize()!.width;
    expect(box.y).toBeLessThan(140);
    expect(width - (box.x + box.width)).toBeLessThan(48);
    expect(box.x).toBeGreaterThan(width / 2);
}

// The one-time message after a change can be taken by a request of another test run that shares this session
// (seen once while three runs went at the same time), so these two may run again.
test.describe('one-time messages', () => {
    test.describe.configure({ retries: 2, timeout: 90_000 });

    test('2.5.8 deleting and answering Delete removes it, and a notice says so', async ({
        page,
    }) => {
        const question = stamp();

        try {
            const row = await addFaq(page, question);
            await row.getByRole('button', { name: 'Delete' }).click();
            const ask = page.getByRole('dialog', { name: 'Confirm deletion' });
            await expect(ask).toContainText(`Delete “${question}”?`);
            await ask.getByRole('button', { name: 'Delete' }).click();
            await expect(row).toHaveCount(0);
            await expect(
                page.getByRole('status').filter({ hasText: 'FAQ deleted.' }),
            ).toBeVisible();

            await page.reload();
            await expect(faqRow(page, question)).toHaveCount(0);
        } finally {
            await removeFaq(page, question);
        }
    });

    test('2.5.10 saving shows a green notice at the top right, read out, that can be closed', async ({
        page,
    }) => {
        const question = stamp();

        try {
            await addFaq(page, question);
            // role="status": a screen reader reads it without moving the focus
            const notice = page
                .getByRole('status')
                .filter({ hasText: 'FAQ created.' });
            await expect(notice).toBeVisible();
            await expect(notice).toContainText('Done');
            expect(await tone(notice)).toBe('green');
            await atTopRight(page, notice);
            await notice.getByRole('button', { name: 'Close message' }).click();
            await expect(notice).toBeHidden();
        } finally {
            await removeFaq(page, question);
        }
    });
});

test('2.5.11 an error shows a red notice that says what to do, and it stays until closed', async ({
    page,
}) => {
    // Only a category that still has sub-categories: the server refuses to delete it, so nothing is lost.
    const category = 'Graphic Design';
    await open(page, '/admin/sub-categories');
    await expect(
        page.locator('main tbody tr', { hasText: category }).first(),
        'the category must have sub-categories, or it would really be deleted',
    ).toBeVisible();

    await open(page, '/admin/categories');
    const row = page.locator('main tbody tr', { hasText: category });
    const notice = page.getByRole('alert').filter({ hasText: 'Cannot delete' });

    // Other test runs share this session; one of their requests can take the one-time message first, so try again.
    for (let attempt = 0; attempt < 3; attempt++) {
        await row.getByRole('button', { name: 'Delete' }).click();
        await page
            .getByRole('dialog', { name: 'Confirm deletion' })
            .getByRole('button', { name: 'Delete' })
            .click();

        const shown = await notice
            .waitFor({ timeout: 5000 })
            .then(() => true)
            .catch(() => false);

        if (shown) {
            break;
        }

        await page.waitForTimeout(500);
    }

    // role="alert": read out at once
    await expect(notice).toBeVisible();
    await expect(notice).toContainText(/sub-categories or portfolio items/);
    expect(await tone(notice)).toBe('red');
    await atTopRight(page, notice);
    // a success notice goes after 4.5 s; this one stays
    await page.waitForTimeout(7000);
    await expect(notice).toBeVisible();
    await notice.getByRole('button', { name: 'Close message' }).click();
    await expect(notice).toBeHidden();
    await expect(row).toHaveCount(1);
});

test('2.5.12 the notifications and call alerts panels open under their buttons, one at a time', async ({
    page,
}) => {
    await open(page, '/admin/faqs');
    const bell = page.getByRole('button', { name: 'Notifications' });
    const calls = page.getByRole('button', { name: 'WhatsApp call alerts' });
    const notifications = page.getByRole('dialog', { name: 'Notifications' });
    const alerts = page.getByRole('dialog', {
        name: 'Call alerts on this device',
    });

    const under = async (button: Locator, panel: Locator) => {
        const b = (await button.boundingBox())!;
        const p = (await panel.boundingBox())!;
        expect(p.y, 'the panel is not under its button').toBeGreaterThanOrEqual(
            b.y + b.height - 4,
        );
        expect(p.y - (b.y + b.height)).toBeLessThan(40);
        // its button stands above the panel's width
        expect(b.x + b.width / 2).toBeGreaterThanOrEqual(p.x);
        expect(b.x + b.width / 2).toBeLessThanOrEqual(p.x + p.width);
    };

    await bell.click();
    await expect(notifications).toBeVisible();
    await under(bell, notifications);

    await calls.click();
    await expect(alerts).toBeVisible();
    await expect(notifications).toBeHidden();
    await under(calls, alerts);

    await bell.click();
    await expect(notifications).toBeVisible();
    await expect(alerts).toBeHidden();
    await page.keyboard.press('Escape');
    await expect(notifications).toBeHidden();
    await expect(bell).toBeFocused();
});
