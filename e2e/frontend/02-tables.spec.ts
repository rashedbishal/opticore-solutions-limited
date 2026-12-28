import type { Browser, Page } from '@playwright/test';
import { as, expect, open, test } from './helpers';

/**
 * 2.6 Tables and lists (docs/frontend-redesign/testing/automated/02-components-and-interactions.md).
 * Nothing shared is changed for good: a bulk action is stopped on its way to the server, a reorder is put back, and
 * the long-named FAQ is this file's own.
 */
test.use(as('admin'));

const PHONE = { width: 375, height: 667 };

/** A signed-in page for a hook, which gets no test fixtures: like them, nothing may leave this machine. */
async function ownPage(browser: Browser) {
    const context = await browser.newContext({
        storageState: as('admin').storageState,
        baseURL: test.info().project.use.baseURL,
    });
    await context.route(
        (url) =>
            !/^(127\.0\.0\.1|localhost|192\.168\.)/.test(url.hostname) ||
            url.pathname.startsWith('/_boost'),
        (route) => route.abort(),
    );

    return context.newPage();
}

const rows = (page: Page) =>
    page.locator('main tbody tr:not(:has(td[colspan]))');

/** The texts of one column of the table on the screen, by its header. */
async function column(page: Page, header: string) {
    return page
        .locator('main table')
        .first()
        .evaluate((table, name) => {
            const heads = [...table.querySelectorAll('thead th')].map((th) =>
                (th.textContent ?? '').trim().toLowerCase(),
            );
            const at = heads.indexOf(name.toLowerCase());

            return [...table.querySelectorAll('tbody tr')]
                .filter((tr) => !tr.querySelector('td[colspan]'))
                .map((tr) =>
                    (tr.children[at] as HTMLElement).innerText
                        .replace(/\s+/g, ' ')
                        .trim(),
                );
        }, header);
}

/** Waits until an Inertia visit has finished. */
const settled = (page: Page) => page.waitForLoadState('networkidle');

test('2.6.1 filtering and searching orders: the rows match, the filters show the choice, Reset clears them', async ({
    page,
}) => {
    // No CMS table sorts by its column headers: there is no sorting to test (checked: no aria-sort, no sort control).
    await open(page, '/admin/orders');
    await expect(page.locator('main th[aria-sort]')).toHaveCount(0);
    const all = await page
        .locator('main')
        .getByText(/\d+ orders total/)
        .innerText();

    // a status
    await page.getByRole('button', { name: 'Status' }).click();
    await page.getByRole('option', { name: 'Processing' }).click();
    await page.getByRole('button', { name: 'Apply' }).click();
    await expect(page).toHaveURL(/status=Processing/);
    await settled(page);
    const statuses = await column(page, 'Payment Status');
    expect(statuses.length).toBeGreaterThan(0);
    expect(new Set(statuses)).toEqual(new Set(['Processing']));
    await expect(page.getByRole('button', { name: 'Status' })).toContainText(
        'Processing',
    );

    // and a search on top of it
    const email = 'audit-client@example.test';
    await page.getByLabel('Search').fill(email);
    await page.getByRole('button', { name: 'Apply' }).click();
    await expect(page).toHaveURL(/search=audit-client/);
    await settled(page);
    const customers = await column(page, 'Customer');
    expect(customers.length).toBeGreaterThan(0);

    for (const customer of customers) {
        expect(customer).toContain(email);
    }

    await expect(page.getByLabel('Search')).toHaveValue(email);
    expect(new Set(await column(page, 'Payment Status'))).toEqual(
        new Set(['Processing']),
    );

    // Reset clears both and brings every order back
    await page.getByRole('button', { name: 'Reset filters' }).click();
    await expect(page).toHaveURL(/\/admin\/orders$/);
    await expect(page.getByLabel('Search')).toHaveValue('');
    await expect(page.getByRole('button', { name: 'Status' })).toContainText(
        'All Statuses',
    );
    await expect(page.locator('main').getByText(/\d+ orders total/)).toHaveText(
        all,
    );
    await expect(
        page.getByRole('button', { name: 'Reset filters' }),
    ).toHaveCount(0);
});

/** Goes to the next and the last page of a filtered list and checks every row on the way. */
const LONG_LISTS = [
    {
        name: 'orders of one status',
        path: '/admin/orders?status=Processing',
        figure: /(\d+) orders? total/,
        perPage: 15,
        // the key of a row, and whether the row fits the filter
        key: 'Transaction ID',
        fits: async (page: Page) =>
            (await column(page, 'Payment Status')).every(
                (status) => status === 'Processing',
            ),
        kept: async (page: Page) => {
            await expect(page).toHaveURL(/status=Processing/);
            await expect(
                page.getByRole('button', { name: 'Status' }),
            ).toContainText('Processing');
        },
        fault: null,
    },
    {
        name: 'admins found by a search',
        path: '/admin/users?search=staff',
        figure: /(\d+) admins? registered/,
        perPage: 10,
        key: 'Admin',
        fits: async (page: Page) =>
            (await column(page, 'Admin')).every((admin) =>
                admin.includes('staff'),
            ),
        kept: async (page: Page) => {
            await expect(page).toHaveURL(/search=staff/);
            await expect(page.getByLabel('Search')).toHaveValue('staff');
        },
        // UserController::index sorts by created_at only (->latest()); the fake admins share three creation times, so
        // Postgres orders the ties differently per page and the same admin shows on two pages while another is never
        // shown. The client list (ClientController::index) has the same ->latest() without a tie-breaker.
        fault: 'the admins list shows the same admin on two pages (sorted by creation time only)',
    },
];

for (const list of LONG_LISTS) {
    test(`2.6.2 the next and the last page of ${list.name}: the right rows, no doubles, the filter kept`, async ({
        page,
    }) => {
        if (list.fault) {
            test.fail(true, list.fault);
        }

        await open(page, list.path);
        const total = Number(
            (
                await page.locator('main').getByText(list.figure).innerText()
            ).match(list.figure)![1],
        );
        // the list must be long enough for this test
        expect(total).toBeGreaterThan(list.perPage * 2);
        const last = Math.ceil(total / list.perPage);
        const seen = new Map<string, number>();
        const take = async (pageNumber: number) => {
            await settled(page);
            await list.kept(page);
            expect(
                await list.fits(page),
                'a row that does not fit the filter',
            ).toBe(true);
            const keys = await column(page, list.key);

            for (const key of keys) {
                expect(
                    seen.get(key),
                    `${key} is on page ${seen.get(key)} and ${pageNumber}`,
                ).toBeUndefined();
                seen.set(key, pageNumber);
            }

            return keys.length;
        };

        expect(await take(1)).toBe(list.perPage);
        await page.getByRole('link', { name: /Next/ }).click();
        await expect(page).toHaveURL(/page=2/);
        expect(await take(2)).toBe(list.perPage);

        await page
            .locator('main')
            .getByRole('link', { name: String(last), exact: true })
            .click();
        await expect(page).toHaveURL(new RegExp(`page=${last}`));
        expect(await take(last)).toBe(total - (last - 1) * list.perPage);
        await expect(page.getByRole('link', { name: /Next/ })).toHaveCount(0);
    });
}

/** Long lists that become cards on a phone. */
const CARD_TABLES = [
    '/admin/clients',
    '/admin/orders',
    '/admin/users',
    '/admin/faqs',
    '/admin/categories',
    '/admin/invoices',
];

test.describe('on a phone', () => {
    test.use({ viewport: PHONE });

    for (const path of CARD_TABLES) {
        test(`2.6.3 ${path}: each row is a card with its labels, nothing missing`, async ({
            page,
        }) => {
            await open(page, path);
            await expect(
                page.locator('main table[data-cards="on"]').first(),
            ).toBeAttached();
            await expect(rows(page).first()).toBeVisible();

            const check = await page
                .locator('main table')
                .first()
                .evaluate((table) => {
                    const heads = [...table.querySelectorAll('thead th')].map(
                        (th) => (th.textContent ?? '').trim(),
                    );
                    const named = heads.filter(Boolean);
                    const faults: string[] = [];

                    [...table.querySelectorAll('tbody tr')]
                        .filter((tr) => !tr.querySelector('td[colspan]'))
                        .forEach((tr, index) => {
                            if (getComputedStyle(tr).display !== 'block') {
                                faults.push(`row ${index + 1} is not a card`);
                            }

                            const shown = [
                                ...tr.querySelectorAll(':scope > td'),
                            ]
                                .filter((td) => td.getClientRects().length > 0)
                                .map((td) => ({
                                    label:
                                        (td as HTMLElement).dataset.label ?? '',
                                    before: getComputedStyle(td, '::before')
                                        .content,
                                }));

                            for (const name of named) {
                                const cell = shown.find(
                                    (c) => c.label === name,
                                );

                                if (!cell) {
                                    faults.push(
                                        `row ${index + 1} has no "${name}"`,
                                    );
                                } else if (
                                    cell.before !== JSON.stringify(name)
                                ) {
                                    faults.push(
                                        `row ${index + 1}: "${name}" shows no label`,
                                    );
                                }
                            }
                        });

                    return {
                        faults: faults.slice(0, 8),
                        headHeight: table
                            .querySelector('thead')!
                            .getBoundingClientRect().height,
                        wide: document.documentElement.scrollWidth,
                    };
                });

            expect(check.faults).toEqual([]);
            // the header row is only for screen readers
            expect(check.headHeight).toBeLessThanOrEqual(1);
            expect(check.wide, 'the page scrolls sideways').toBeLessThanOrEqual(
                PHONE.width,
            );
        });
    }
});

/** Lists with a search: something that cannot exist. */
for (const [path, field] of [
    ['/admin/clients', 'Search'],
    ['/admin/users', 'Search'],
    ['/admin/orders', 'Search'],
] as const) {
    test(`2.6.4 searching ${path} for nothing says so and offers a way back`, async ({
        page,
    }) => {
        await open(page, path);
        const before = await rows(page).count();
        await page.getByLabel(field).fill('zzqx-nothing-like-this-0000');
        await page.getByRole('button', { name: 'Apply' }).click();
        await expect(page).toHaveURL(/search=zzqx/);
        await expect(page.locator('main tbody')).toContainText(/No \w+ found/);
        await expect(rows(page)).toHaveCount(0);

        await page.getByRole('button', { name: 'Reset filters' }).click();
        await expect(page.getByLabel(field)).toHaveValue('');
        await expect(rows(page)).toHaveCount(before);
    });
}

/** Lists that are empty in the fake data: what will appear, and how to add the first one. */
for (const [path, empty, add] of [
    ['/admin/leads/tags', /No tags yet/, 'Add tag'],
    ['/admin/leads/scoring-rules', /No rules yet.+leads show/, 'Add rule'],
] as const) {
    test(`2.6.5 the empty ${path} says what will appear and what to do`, async ({
        page,
    }) => {
        await open(page, path);
        await expect(page.locator('main').getByText(empty)).toBeVisible();
        await expect(
            page.locator('main').getByRole('button', { name: add }),
        ).toBeVisible();
    });
}

/** Rows of these tables: every column that is shown has a value or a dash. */
const VALUE_TABLES = [
    '/admin/clients',
    '/admin/orders',
    '/admin/users',
    '/admin/invoices',
];

test('2.6.6 a missing value shows a dash, never an empty cell', async ({
    page,
}) => {
    let dashes = 0;

    for (const path of VALUE_TABLES) {
        await open(page, path);
        await expect(rows(page).first()).toBeVisible();
        const found = await page
            .locator('main table')
            .first()
            .evaluate((table) => {
                const heads = [...table.querySelectorAll('thead th')].map(
                    (th) => (th.textContent ?? '').trim(),
                );
                const blank: string[] = [];
                let dash = 0;

                [...table.querySelectorAll('tbody tr')]
                    .filter((tr) => !tr.querySelector('td[colspan]'))
                    .forEach((tr, row) => {
                        [...tr.children].forEach((td, at) => {
                            const cell = td as HTMLElement;

                            if (
                                !heads[at] ||
                                cell.getClientRects().length === 0
                            ) {
                                return;
                            }

                            const text = cell.innerText.trim();

                            if (text === '—' || text === '-') {
                                dash++;
                            }

                            if (
                                !text &&
                                !cell.querySelector(
                                    'img, svg, button, input, a',
                                )
                            ) {
                                blank.push(`row ${row + 1} "${heads[at]}"`);
                            }
                        });
                    });

                return { blank: blank.slice(0, 8), dash };
            });
        expect(found.blank, `${path} has empty cells`).toEqual([]);
        dashes += found.dash;
    }

    // the fake data has missing values (an order without a number, a client without a phone)
    expect(dashes).toBeGreaterThan(0);
});

test.describe('a very long name', () => {
    const question =
        `Ch2 table test ${Date.now()} ${'a very long question that keeps going and going '.repeat(4)}end`.trim();

    test.beforeAll(async ({ browser }) => {
        const page = await ownPage(browser);
        await open(page, '/admin/faqs');
        await page.getByRole('button', { name: 'Add FAQ' }).click();
        const form = page.getByRole('dialog', { name: 'Add FAQ' });
        await form.getByLabel('Question').fill(question);
        await form.getByLabel('Answer').fill('Made by an automated test.');
        await form.getByLabel('Sort Order').fill('0');
        await form.getByLabel('Active (visible on FAQ page)').uncheck();
        await form.getByRole('button', { name: 'Save FAQ' }).click();
        await expect(form).toBeHidden();
        await page.context().close();
    });

    test.afterAll(async ({ browser }) => {
        const page = await ownPage(browser);
        await open(page, '/admin/faqs');
        const row = page.locator('main tbody tr', {
            hasText: 'Ch2 table test',
        });

        while ((await row.count()) > 0) {
            await row.first().getByRole('button', { name: 'Delete' }).click();
            await page
                .getByRole('dialog', { name: 'Confirm deletion' })
                .getByRole('button', { name: 'Delete' })
                .click();
            await page.waitForTimeout(1500);
        }

        await page.context().close();
    });

    /** Whether the whole name can be read: not cut off, or given in full as a tooltip. */
    const readable = (page: Page) =>
        page
            .locator('main tbody tr', { hasText: 'Ch2 table test' })
            .getByText(question.slice(0, 30))
            .evaluate((el, full) => {
                const cut =
                    el.scrollWidth > el.clientWidth + 1 ||
                    el.scrollHeight > el.clientHeight + 1;
                const titled = !!el
                    .closest('[title]')
                    ?.getAttribute('title')
                    ?.includes(full);

                return !cut || titled;
            }, question);

    test.describe('on a phone', () => {
        test.use({ viewport: PHONE });

        test('2.6.6 it wraps in the card on a phone', async ({ page }) => {
            await open(page, '/admin/faqs');
            expect(await readable(page)).toBe(true);
            expect(
                await page.evaluate(() => document.documentElement.scrollWidth),
            ).toBeLessThanOrEqual(PHONE.width);
        });
    });

    test('2.6.6 it can be read in full on a desktop', async ({ page }) => {
        // FAULT: the FAQ list cuts a long question off with an ellipsis (`truncate`, pages/Admin/Faq/Index.tsx) and
        // gives no tooltip, so the rest cannot be read without opening the form.
        test.fail();
        await open(page, '/admin/faqs');
        expect(await readable(page)).toBe(true);
    });
});

test('2.6.7 the bulk bar counts the marked rows and sends only those', async ({
    page,
}) => {
    await open(page, '/admin/leads');
    const ids = await page.evaluate(() =>
        (
            JSON.parse(
                document.querySelector('script[data-page]')!.textContent!,
            ).props.leads.data as { id: string }[]
        ).map((lead) => lead.id),
    );
    expect(ids.length).toBeGreaterThan(3);

    // the change is stopped on its way: only what would be sent is checked
    let sent: { action?: string; lead_ids?: string[] } | null = null;
    await page.route('**/admin/leads/bulk', async (route) => {
        sent = route.request().postDataJSON();
        await route.abort();
    });

    const boxes = page.locator('main tbody input[type="checkbox"]');
    await boxes.nth(0).check();
    await boxes.nth(2).check();
    await boxes.nth(3).check();
    await expect(page.getByText('3 selected')).toBeVisible();
    await boxes.nth(3).uncheck();
    await expect(page.getByText('2 selected')).toBeVisible();

    await page.getByRole('button', { name: 'Action' }).click();
    await page.getByRole('option', { name: 'Unassign' }).click();
    await page.getByRole('button', { name: 'Apply', exact: true }).click();
    await expect.poll(() => sent).not.toBeNull();
    expect(sent!.action).toBe('unassign');
    expect(sent!.lead_ids).toEqual([ids[0], ids[2]]);

    // "Select all on this page" marks the page; Clear empties the bar
    await page
        .getByRole('checkbox', { name: 'Select all on this page' })
        .check();
    await expect(page.getByText(`${ids.length} selected`)).toBeVisible();
    await page.getByRole('button', { name: 'Clear' }).click();
    await expect(page.getByText(/\d+ selected/)).toHaveCount(0);
});

const STATUSES = '/admin/lead-settings/statuses';

const statusNames = (page: Page) =>
    page
        .locator('main ul > li')
        .evaluateAll((items) =>
            items.map((li) =>
                (li.querySelector('.truncate')?.textContent ?? '').trim(),
            ),
        );

/** Puts the statuses back in the order they had, whatever happened in the test. */
async function restore(page: Page, ids: string[]) {
    const token = (await page.context().cookies()).find(
        (cookie) => cookie.name === 'XSRF-TOKEN',
    )?.value;
    await page.request.post(`${STATUSES}/reorder`, {
        data: { ids },
        headers: {
            'X-XSRF-TOKEN': decodeURIComponent(token ?? ''),
            'X-Requested-With': 'XMLHttpRequest',
            Accept: 'text/html, application/xhtml+xml',
        },
    });
}

const statusIds = (page: Page) =>
    page.evaluate(() =>
        (
            JSON.parse(
                document.querySelector('script[data-page]')!.textContent!,
            ).props.statuses as { id: string }[]
        ).map((status) => status.id),
    );

const grip = (page: Page, name: string) =>
    page.getByRole('button', { name: `Drag to reorder ${name}` });

test.describe('reordering', () => {
    // both change the same list
    test.describe.configure({ mode: 'serial' });

    test('2.6.8 a dragged status follows the pointer, drops where shown, and stays after a reload', async ({
        page,
    }) => {
        await open(page, STATUSES);
        const before = await statusNames(page);
        const ids = await statusIds(page);
        expect(before.length).toBeGreaterThan(2);

        try {
            const from = (await grip(page, before[0]).boundingBox())!;
            const to = (await grip(page, before[1]).boundingBox())!;
            const item = page.locator('main ul > li').first();
            const start = (await item.boundingBox())!.y;
            const saved = page.waitForResponse(
                (r) =>
                    r.url().includes('/statuses/reorder') &&
                    r.request().method() === 'POST',
            );
            const x = from.x + from.width / 2;
            await page.mouse.move(x, from.y + from.height / 2);
            await page.mouse.down();
            // in small steps, as a hand moves; it follows the pointer
            await page.mouse.move(x, from.y + from.height / 2 + 30, {
                steps: 6,
            });
            await expect
                .poll(async () => (await item.boundingBox())!.y)
                .toBeGreaterThan(start + 15);
            await page.mouse.move(x, to.y + to.height / 2 + 8, { steps: 10 });
            await page.mouse.up();
            await saved;

            const expected = [before[1], before[0], ...before.slice(2)];
            await expect.poll(() => statusNames(page)).toEqual(expected);
            await page.reload();
            await expect.poll(() => statusNames(page)).toEqual(expected);
        } finally {
            await restore(page, ids);
        }

        await page.reload();
        await expect.poll(() => statusNames(page)).toEqual(before);
    });

    test('2.6.9 the same reorder with the keyboard', async ({ page }) => {
        await open(page, STATUSES);
        const before = await statusNames(page);
        const ids = await statusIds(page);

        try {
            const move = async (name: string, key: 'ArrowDown' | 'ArrowUp') => {
                const saved = page.waitForResponse(
                    (r) =>
                        r.url().includes('/statuses/reorder') &&
                        r.request().method() === 'POST',
                );
                await grip(page, name).focus();
                await page.keyboard.press('Space');
                await page.waitForTimeout(200);
                await page.keyboard.press(key);
                await page.waitForTimeout(300);
                await page.keyboard.press('Space');
                await saved;
            };

            await move(before[0], 'ArrowDown');
            const expected = [before[1], before[0], ...before.slice(2)];
            await expect.poll(() => statusNames(page)).toEqual(expected);
            await page.reload();
            await expect.poll(() => statusNames(page)).toEqual(expected);

            // and back up again
            await move(before[0], 'ArrowUp');
            await expect.poll(() => statusNames(page)).toEqual(before);
            await page.reload();
            await expect.poll(() => statusNames(page)).toEqual(before);
        } finally {
            await restore(page, ids);
        }
    });
});

/** Figures over a list: "30 clients registered" must be the number of rows in all its pages. */
for (const [path, figure, perPage] of [
    ['/admin/clients', /(\d+) clients? registered/, 10],
    ['/admin/users', /(\d+) admins? registered/, 10],
    ['/admin/orders', /(\d+) orders? total/, 15],
] as const) {
    test(`2.6.10 the figure over ${path} agrees with its table`, async ({
        page,
    }) => {
        await open(page, path);
        const text = await page.locator('main').getByText(figure).innerText();
        const total = Number(text.match(figure)![1]);
        expect(await rows(page).count()).toBe(Math.min(total, perPage));

        const last = Math.max(1, Math.ceil(total / perPage));
        await open(page, `${path}?page=${last}`);
        expect(await rows(page).count()).toBe(total - (last - 1) * perPage);
        // and there is no page after it
        await open(page, `${path}?page=${last + 1}`);
        await expect(rows(page)).toHaveCount(0);
    });
}
