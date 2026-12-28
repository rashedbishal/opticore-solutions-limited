import type { Page } from '@playwright/test';
import type { Area } from './helpers';
import { devices } from '@playwright/test';
import { as, expect, open, test } from './helpers';

/*
 * Chapter 2.2, text fields (docs/frontend-redesign/testing/automated/02-components-and-interactions.md).
 * Saving happens only in the FAQ list: every FAQ made here starts with PREFIX, is hidden from the public page and is
 * deleted again. Number fields are tried with values the server refuses, so nothing is stored.
 */

const PREFIX = 'e2e-ch2-fields';

/*
 * 2.2.7 answers the page itself (route.fulfill). Chrome counts such a page as a public address and then refuses the
 * local Vite server, so its local-network checks are switched off for this file (it changes nothing else).
 */
test.use({
    launchOptions: {
        args: [
            '--disable-3d-apis',
            '--disable-features=LocalNetworkAccessChecks,PrivateNetworkAccessChecks,BlockInsecurePrivateNetworkRequests,PrivateNetworkAccessSendPreflights',
        ],
    },
});

/** Forms whose labels and fields are tried, by who opens them. */
const FORMS: [Area, string, string?][] = [
    ['admin', '/admin/employees/create'],
    ['admin', '/admin/faqs/create'],
    ['admin', '/admin/blogs/create'],
    ['admin', '/admin/tasks/create'],
    ['admin', '/admin/users/create'],
    ['admin', '/admin/job-listings/create'],
    ['admin', '/admin/categories/create'],
    ['staff', '/staff/profile'],
    ['client', '/profile', 'Account Settings'],
];

/** Forms where a visible label is not tied to its field: pressing it does nothing (see the report). */
const LOOSE = '<label> without htmlFor (the fields have an aria-label instead)';
const LOOSE_LABELS: Record<string, string> = {
    '/admin/faqs/create': `Faq/Create.tsx: ${LOOSE}`,
    '/admin/blogs/create': `Blog/Create.tsx: ${LOOSE}`,
    '/admin/tasks/create': `Task/Create.tsx (Client Name, Client Email, Task Name): ${LOOSE}`,
    '/admin/users/create': `User/Create.tsx (Name, Email, Password): ${LOOSE}`,
    '/admin/job-listings/create': `JobListing/Create.tsx: ${LOOSE}`,
    '/admin/categories/create': `Category/Create.tsx: ${LOOSE}`,
};

/** Opens a page and, when given, the tab that holds its form. */
async function openForm(page: Page, path: string, tab?: string) {
    await open(page, path);

    if (tab) {
        await page
            .getByRole('button', { name: tab })
            .or(page.getByRole('tab', { name: tab }))
            .first()
            .click();
    }

    await page.waitForLoadState('networkidle');
}

/** Pages with a search field, by who opens them. */
const SEARCHES: [Area, string][] = [
    ['admin', '/admin/tasks'],
    ['admin', '/admin/clients'],
    ['admin', '/admin/orders'],
    ['admin', '/admin/leads'],
    ['admin', '/admin/employees'],
    ['admin', '/admin/users'],
    ['admin', '/admin/job-applications'],
    ['admin', '/admin/transactions'],
];

const TEXT_FIELDS =
    'input:is([type="text"], [type="email"], [type="search"], [type="tel"], [type="url"], [type="password"], [type="number"], :not([type])), textarea';

/** WCAG contrast of two rgb triples. */
function contrast(a: number[], b: number[]) {
    const lum = (c: number[]) => {
        const [r, g, bl] = c.map((v) => {
            const s = v / 255;

            return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
        });

        return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
    };
    const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);

    return (hi + 0.05) / (lo + 0.05);
}

/** Removes the FAQs this file made. */
async function sweepFaqs(page: Page) {
    for (let round = 0; round < 10; round++) {
        await open(page, '/admin/faqs');
        const row = page.locator('main tbody tr', { hasText: PREFIX }).first();

        if (!(await row.count())) {
            return;
        }

        await row.getByRole('button', { name: 'Delete' }).click();
        await page
            .getByRole('dialog')
            .getByRole('button', { name: 'Delete' })
            .click();
        await expect(page.getByRole('dialog')).toHaveCount(0);
        await page.waitForLoadState('networkidle');
    }
}

for (const [area, path, tab] of FORMS) {
    test.describe(`${area} ${path}`, () => {
        test.use(as(area));

        test(`2.2.1 pressing each label of ${path} puts the cursor in its field`, async ({
            page,
        }) => {
            test.fail(path in LOOSE_LABELS, `Fault: ${LOOSE_LABELS[path]}`);
            await openForm(page, path, tab);
            // every visible label that stands for a text field (dates, checkboxes and dropdowns: chapter 2.3, 2.4)
            const labels = await page.evaluate((sel) => {
                const shown = (el: Element) => {
                    const b = el.getBoundingClientRect();

                    return b.width > 1 && b.height > 1;
                };
                const out: { index: number; text: string; tied: boolean }[] =
                    [];
                const all = [...document.querySelectorAll('main label')];

                all.forEach((label, index) => {
                    if (!shown(label)) {
                        return;
                    }

                    const control = (label as HTMLLabelElement).control;

                    if (control) {
                        if (control.matches(sel)) {
                            out.push({
                                index,
                                text: label.textContent!.trim(),
                                tied: true,
                            });
                        }

                        return;
                    }

                    // a loose label: the field right after it (in its own box) is what a person expects to get
                    const next = label.parentElement?.querySelector(sel);

                    if (
                        next &&
                        shown(next) &&
                        label.parentElement!.querySelectorAll('label')
                            .length === 1
                    ) {
                        out.push({
                            index,
                            text: label.textContent!.trim(),
                            tied: false,
                        });
                    }
                });

                return out;
            }, TEXT_FIELDS);

            expect(labels.length).toBeGreaterThan(0);
            const failed: string[] = [];

            for (const label of labels) {
                const el = page.locator('main label').nth(label.index);
                await el.click();
                const focused = await page.evaluate(
                    () =>
                        document.activeElement?.matches(
                            'input, textarea, [contenteditable]',
                        ) ?? false,
                );
                const own = await el.evaluate(
                    (l) =>
                        document.activeElement ===
                            (l as HTMLLabelElement).control ||
                        l.parentElement?.contains(document.activeElement),
                );

                if (!focused || !own) {
                    failed.push(
                        `${label.text} (${label.tied ? 'tied, but the cursor went elsewhere' : 'not tied to its field'})`,
                    );
                }
            }

            expect(failed, 'labels that do not reach their field').toEqual([]);
        });

        test(`2.2.2 a very long word stays inside the fields of ${path}`, async ({
            page,
        }) => {
            for (const size of [
                { width: 1440, height: 900 },
                { width: 375, height: 667 },
            ]) {
                await page.setViewportSize(size);
                await openForm(page, path, tab);
                const fields = page.locator(
                    `main :is(${TEXT_FIELDS}):not([type="password"]):not([type="number"]):visible`,
                );
                const count = await fields.count();
                expect(count).toBeGreaterThan(0);
                const word = 'Supercalifragilistic'.repeat(15);

                for (let i = 0; i < count; i++) {
                    const field = fields.nth(i);

                    if (!(await field.isEditable())) {
                        continue;
                    }

                    const before = (await field.boundingBox())!;
                    await field.fill(word);
                    const after = (await field.boundingBox())!;
                    expect(
                        Math.round(after.width),
                        `field ${i} grew`,
                    ).toBeLessThanOrEqual(Math.round(before.width) + 1);
                    // a text area wraps the word; it never scrolls sideways
                    const sideways = await field.evaluate(
                        (el) =>
                            el.tagName === 'TEXTAREA' &&
                            el.scrollWidth > el.clientWidth + 1,
                    );
                    expect(sideways, `text area ${i} scrolls sideways`).toBe(
                        false,
                    );
                }

                const wide = await page.evaluate(
                    () =>
                        document.documentElement.scrollWidth -
                        document.documentElement.clientWidth,
                );
                expect(wide, `the page widened at ${size.width}px`).toBe(0);
            }
        });
    });
}

test.describe('as the mother admin', () => {
    test.use(as('admin'));

    test.afterEach(async ({ page }, info) => {
        if (info.title.startsWith('2.2.3') || info.title.startsWith('2.2.6')) {
            await sweepFaqs(page);
        }
    });

    test('2.2.3 pasted text with line breaks, emoji and Bangla is kept after saving', async ({
        page,
        context,
    }) => {
        await context.grantPermissions(['clipboard-read', 'clipboard-write']);
        const stamp = Date.now();
        const question = `${PREFIX} ${stamp} কেমন আছেন? 🎬✨`;
        const answer = `প্রথম লাইন: ভিডিও সম্পাদনা 🎥\nSecond line\n\nAfter an empty line 👍🏽 শেষ`;

        await open(page, '/admin/faqs/create');
        const paste = async (name: string, text: string) => {
            const field = page.getByRole('textbox', { name });
            await field.click();
            await page.evaluate((t) => navigator.clipboard.writeText(t), text);
            await page.keyboard.press('ControlOrMeta+V');

            return field;
        };

        // a one-line field takes the line breaks out; the rest arrives as it was
        const q = await paste('Question', `${question}\nline two`);
        await expect(q).toHaveValue(
            new RegExp(`^${question.replace(/[?]/g, '\\?')} ?line two$`),
        );
        await q.fill(question);
        const a = await paste('Answer', answer);
        await expect(a).toHaveValue(answer);
        await page.getByLabel('Active (visible on FAQ page)').uncheck();
        await page.getByRole('button', { name: 'Save FAQ' }).click();

        await expect(page).toHaveURL(/\/admin\/faqs$/);
        const row = page.locator('main tbody tr', { hasText: question });
        await expect(row).toHaveCount(1);
        await expect(row).toContainText('কেমন আছেন? 🎬✨');

        // opened again, the text is exactly what was pasted
        await row.getByRole('button', { name: 'Edit' }).click();
        const dialog = page.getByRole('dialog');
        await expect(
            dialog.getByRole('textbox', { name: 'Question' }),
        ).toHaveValue(question);
        await expect(
            dialog.getByRole('textbox', { name: 'Answer' }),
        ).toHaveValue(answer);

        // Bangla is drawn with a real font, not as empty boxes: its glyphs have width
        const width = await row.evaluate((el) => {
            const span = document.createElement('span');
            span.textContent = 'কেমন';
            span.style.font = getComputedStyle(el).font;
            el.appendChild(span);
            const w = span.getBoundingClientRect().width;
            span.remove();

            return w;
        });
        expect(width).toBeGreaterThan(10);
    });

    test('2.2.5 the eye button of a password field shows and hides it, and the cursor stays', async ({
        page,
    }) => {
        test.fail(
            true,
            'Fault: pressing the eye moves the focus to the eye button (CmsPasswordField in CmsDialog.tsx): the cursor leaves the field',
        );
        await open(page, '/admin/tasks');
        await page
            .locator('main tbody tr')
            .first()
            .getByRole('button', { name: 'Delete' })
            .click();
        const dialog = page.getByRole('dialog');
        const field = dialog.getByLabel('Mother admin password');
        await field.fill('not-a-real-password');
        await field.evaluate((el: HTMLInputElement) =>
            el.setSelectionRange(4, 4),
        );

        await dialog.getByRole('button', { name: 'Show password' }).click();
        await expect(field).toHaveAttribute('type', 'text');
        await expect(field).toHaveValue('not-a-real-password');
        await dialog.getByRole('button', { name: 'Hide password' }).click();
        await expect(field).toHaveAttribute('type', 'password');

        // nothing was deleted: leave with Escape
        const cursor = await field.evaluate((el: HTMLInputElement) => ({
            focused: document.activeElement === el,
            at: el.selectionStart,
        }));
        await page.keyboard.press('Escape');
        await expect(dialog).toHaveCount(0);
        expect(cursor).toEqual({ focused: true, at: 4 });
    });

    test('2.2.6 a number field refuses letters, a negative amount and 0, and says why', async ({
        page,
    }) => {
        // Petty cash: the amount must be at least 0.01 (the server says the same, so nothing is stored).
        await open(page, '/admin/expenses/petty-cash');
        const amount = page.getByRole('spinbutton', { name: 'Amount' });
        const form = page.locator('main form').first();
        await form.getByRole('textbox').last().fill(`${PREFIX} refused`);
        let posts = 0;
        page.on(
            'request',
            (r) =>
                r.method() === 'POST' &&
                r.url().includes('/admin/expenses/petty-cash') &&
                posts++,
        );

        // letters cannot be typed into it at all
        await amount.click();
        await page.keyboard.type('abc');
        await expect(amount).toHaveValue('');

        for (const value of ['-5', '0']) {
            await amount.fill(value);
            await form.locator('button[type="submit"]').click();
            const message = await amount.evaluate(
                (el: HTMLInputElement) => el.validationMessage,
            );
            expect(message, `${value} was not refused`).toMatch(
                /greater than or equal to 0\.01|0\.01/,
            );
        }

        expect(posts, 'a refused amount was sent').toBe(0);
        await expect(page.locator('main')).not.toContainText(
            `${PREFIX} refused`,
        );

        // The FAQ order: negative is refused, 0 is allowed and kept
        await open(page, '/admin/faqs/create');
        const order = page.getByRole('spinbutton', { name: 'Sort Order' });
        await page
            .getByRole('textbox', { name: 'Question' })
            .fill(`${PREFIX} order ${Date.now()}`);
        await page.getByLabel('Active (visible on FAQ page)').uncheck();
        await order.fill('-1');
        await page.getByRole('button', { name: 'Save FAQ' }).click();
        expect(
            await order.evaluate(
                (el: HTMLInputElement) => el.validationMessage,
            ),
        ).toMatch(/greater than or equal to 0/);
        await expect(page).toHaveURL(/\/admin\/faqs\/create$/);
        await order.click();
        await page.keyboard.press('ControlOrMeta+A');
        await page.keyboard.type('x');
        expect(
            await order.evaluate((el: HTMLInputElement) => el.value),
        ).not.toContain('x');
    });
});

/** Search fields a little lower than the dropdowns beside them (see the report). */
const SHORT_SEARCH: Record<string, string> = {
    '/admin/employees':
        'the search field is 40px high, the dropdowns beside it 44px (Employee/Index.tsx)',
    '/admin/job-applications':
        'the search field is 40px high, the dropdown beside it 44px (JobApplication/Index.tsx)',
};

for (const [area, path] of SEARCHES) {
    test.describe(`search, ${area} ${path}`, () => {
        test.use(as(area));

        test(`2.2.8 searching ${path}: results follow the text; clearing brings everything back`, async ({
            page,
        }) => {
            await open(page, path);
            await page.waitForLoadState('networkidle');
            const box = page
                .locator(
                    'main input:is([type="search"], [id$="-search"]):visible',
                )
                .first();
            const rows = page.locator('main tbody tr:visible');
            const before = await rows.allInnerTexts();
            expect(before.length).toBeGreaterThan(1);

            // a word from the first row that not every row has
            const term = before[0]
                .split(/[^\p{L}]+/u)
                .filter((w) => w.length >= 4)
                .find(
                    (w) =>
                        !before.every((r) =>
                            r.toLowerCase().includes(w.toLowerCase()),
                        ),
                );
            expect(term, 'no word to search for').toBeTruthy();

            const narrowed = async () => {
                const now = await rows.allInnerTexts();

                return (
                    now.length > 0 &&
                    now.join('|') !== before.join('|') &&
                    now.every((r) =>
                        r.toLowerCase().includes(term!.toLowerCase()),
                    )
                );
            };
            const restored = async () =>
                (await rows.allInnerTexts()).join('|') === before.join('|');
            // Some lists search as you type, others when Enter (or Apply) is pressed: both are accepted, and noted.
            const settle = async (check: () => Promise<boolean>) => {
                try {
                    await expect.poll(check, { timeout: 3_000 }).toBe(true);

                    return 'as you type';
                } catch {
                    await box.press('Enter');
                    await expect.poll(check, { timeout: 10_000 }).toBe(true);

                    return 'after Enter';
                }
            };

            await box.fill(term!);
            const how = await settle(narrowed);
            // the text stays in the field, so the person sees what the list is filtered by
            await expect(box).toHaveValue(term!);

            await box.fill('');
            await settle(restored);
            test.info().annotations.push({
                type: 'searches',
                description: how,
            });
        });

        test(`2.2.9 the search field of ${path} and the dropdowns beside it: same height, in one line`, async ({
            page,
        }) => {
            test.fail(path in SHORT_SEARCH, `Fault: ${SHORT_SEARCH[path]}`);
            await open(page, path);
            await page.waitForLoadState('networkidle');
            const found = await page.evaluate(() => {
                const search = [
                    ...document.querySelectorAll<HTMLInputElement>(
                        'main input:is([type="search"], [id$="-search"])',
                    ),
                ].find((i) => i.getBoundingClientRect().width > 1)!;
                const s = search.getBoundingClientRect();
                // dropdowns on the same line: their boxes overlap the search field vertically
                const beside = [
                    ...document.querySelectorAll(
                        'main button[aria-haspopup="listbox"], main select',
                    ),
                ]
                    .map((el) => el.getBoundingClientRect())
                    .filter(
                        (r) =>
                            r.width > 1 && r.top < s.bottom && r.bottom > s.top,
                    );

                return {
                    search: { top: s.top, height: s.height },
                    beside: beside.map((r) => ({
                        top: r.top,
                        height: r.height,
                    })),
                };
            });

            test.info().annotations.push({
                type: 'dropdowns beside',
                description: String(found.beside.length),
            });

            for (const d of found.beside) {
                expect(
                    Math.abs(d.height - found.search.height),
                    `search ${found.search.height}px, dropdown ${d.height}px`,
                ).toBeLessThanOrEqual(1);
                expect(
                    Math.abs(d.top - found.search.top),
                    `search at ${found.search.top}, dropdown at ${d.top}`,
                ).toBeLessThanOrEqual(1);
            }
        });
    });
}

test.describe('signed out', () => {
    test.use({ storageState: { cookies: [], origins: [] } });

    test('2.2.5 the eye button on the CMS sign-in page shows and hides the password; the cursor stays', async ({
        page,
    }) => {
        test.fail(
            true,
            'Fault: the eye on Admin/Auth/Login.tsx takes the focus when pressed (tabIndex -1 still takes a mouse focus): the cursor leaves the field',
        );
        await page.goto('/admin/login');
        const field = page.locator('input#password');
        await field.fill('not-a-real-password');
        await field.evaluate((el: HTMLInputElement) =>
            el.setSelectionRange(4, 4),
        );
        await page.getByRole('button', { name: 'Show password' }).click();
        await expect(field).toHaveAttribute('type', 'text');
        await page.getByRole('button', { name: 'Hide password' }).click();
        await expect(field).toHaveAttribute('type', 'password');
        await expect(field).toHaveValue('not-a-real-password');
        expect(
            await field.evaluate((el: HTMLInputElement) => ({
                focused: document.activeElement === el,
                at: el.selectionStart,
            })),
        ).toEqual({ focused: true, at: 4 });
    });

    for (const door of ['/admin/login', '/login', '/staff/login']) {
        test(`2.2.4 text the browser fills in by itself stays readable on ${door}`, async ({
            page,
        }) => {
            // Proxy: a script cannot make Chrome autofill. The theme's own :-webkit-autofill rule (app.css) paints
            // the text in var(--foreground) and lays a 16% dark (#232323) veil over the field; that colour is worked
            // out on each field and compared with the field as drawn (a screenshot pixel) under the same veil.
            test.fail(
                door === '/admin/login',
                'Fault: on the dark CMS sign-in page var(--foreground) is dark ink, so autofilled text would be dark on dark (app.css autofill rule)',
            );
            await page.goto(door);
            await page.waitForLoadState('networkidle');
            expect(await autofillContrast(page, door)).toEqual([]);
        });
    }
});

/** Fields of the page whose autofill text would be hard to read; see 2.2.4. */
async function autofillContrast(page: Page, path: string) {
    const fields = page.locator(
        'input:is([type="text"], [type="email"], [type="password"], [type="tel"], :not([type])):visible',
    );
    const out: string[] = [];

    for (let i = 0; i < (await fields.count()); i++) {
        const field = fields.nth(i);
        const ink = await field.evaluate((el: HTMLInputElement) => {
            el.dataset.placeholder = el.placeholder;
            el.placeholder = '';
            el.style.caretColor = 'transparent';
            const probe = document.createElement('span');
            probe.style.color = 'var(--foreground)';
            el.parentElement!.appendChild(probe);
            // resolve any colour notation to rgb with a canvas
            const c = document.createElement('canvas').getContext('2d')!;
            c.fillStyle = getComputedStyle(probe).color;
            c.fillRect(0, 0, 1, 1);
            const [r, g, b] = c.getImageData(0, 0, 1, 1).data;
            probe.remove();

            return [r, g, b];
        });
        const shot = await field.screenshot({ animations: 'disabled' });
        const ground = await page.evaluate(async (png) => {
            const img = new Image();
            img.src = `data:image/png;base64,${png}`;
            await img.decode();
            const c = document.createElement('canvas');
            c.width = img.width;
            c.height = img.height;
            const ctx = c.getContext('2d')!;
            ctx.drawImage(img, 0, 0);
            // the middle band of the field, away from its border
            const d = ctx.getImageData(
                Math.round(img.width * 0.2),
                Math.round(img.height * 0.3),
                Math.max(1, Math.round(img.width * 0.6)),
                Math.max(1, Math.round(img.height * 0.4)),
            ).data;
            const sum = [0, 0, 0];

            for (let p = 0; p < d.length; p += 4) {
                sum[0] += d[p];
                sum[1] += d[p + 1];
                sum[2] += d[p + 2];
            }

            return sum.map((v) => v / (d.length / 4));
        }, shot.toString('base64'));
        const veil = ground.map((v) => v * (1 - 0.16) + 35 * 0.16);
        const ratio = contrast(ink, veil);
        await field.evaluate((el: HTMLInputElement) => {
            el.placeholder = el.dataset.placeholder ?? '';
        });

        if (ratio < 4.5) {
            out.push(
                `${path} field ${i}: ink rgb(${ink}) on rgb(${veil.map(Math.round)}) = ${ratio.toFixed(2)}`,
            );
        }
    }

    return out;
}

for (const [area, path, tab] of [
    ['admin', '/admin/employees/create'],
    ['staff', '/staff/profile'],
    ['client', '/profile', 'Account Settings'],
] as [Area, string, string?][]) {
    test.describe(`autofill, ${area}`, () => {
        test.use(as(area));

        test(`2.2.4 text the browser fills in by itself stays readable on ${path}`, async ({
            page,
        }) => {
            await openForm(page, path, tab);
            expect(await autofillContrast(page, path)).toEqual([]);
        });
    });
}

test.describe('large amounts', () => {
    // The amounts are made large in the page's own data on the way in (nothing is stored); see the top of the file.

    const PAGES: [Area, string, string?][] = [
        ['client', '/invoices'],
        ['client', '/quotations'],
        ['staff', '/staff/payslips'],
        [
            'admin',
            '/admin/expenses/petty-cash',
            'the CMS shows the server\'s plain decimals ("999999999.99"): PettyCash.tsx does not use money() from lib/money.ts',
        ],
        [
            'admin',
            '/admin/invoices',
            'the CMS invoice list shows plain decimals ("999999999.99"): Invoice/Index.tsx does not use money()',
        ],
    ];

    for (const [area, path, fault] of PAGES) {
        test.describe(`${area} ${path}`, () => {
            test.use(as(area));

            test(`2.2.7 a very large amount is shown in full with separators on ${path}`, async ({
                page,
            }) => {
                test.fail(!!fault, `Fault: ${fault}`);
                let changed = 0;
                await page.route(
                    (url) => url.port === '8000',
                    async (route) => {
                        if (route.request().resourceType() !== 'document') {
                            return route.continue();
                        }

                        const reply = await route.fetch();
                        const body = (await reply.text()).replace(
                            /"(amount|outstanding|total|balance|subtotal|gross|net|net_pay|gross_pay|paid)":"-?\d+(\.\d+)?"/g,
                            (_, key) => {
                                changed++;

                                return `"${key}":"999999999.99"`;
                            },
                        );
                        await route.fulfill({ response: reply, body });
                    },
                );

                for (const size of [
                    { width: 1440, height: 900 },
                    { width: 320, height: 640 },
                ]) {
                    await page.setViewportSize(size);
                    await open(page, path);
                    expect(
                        changed,
                        'no amount in the page data',
                    ).toBeGreaterThan(0);
                    const shown = page.getByText('999,999,999.99').first();
                    await expect(shown).toBeVisible();

                    // the number fits its card: nothing around it is cut off or scrolls sideways, the page stays put
                    const broken = await shown.evaluate((el) => {
                        const box = el.getBoundingClientRect();
                        let node = el.parentElement;
                        const out: string[] = [];

                        while (node && node.tagName !== 'MAIN') {
                            const r = node.getBoundingClientRect();
                            const s = getComputedStyle(node);

                            if (
                                s.overflowX !== 'visible' &&
                                s.overflowX !== 'auto' &&
                                s.overflowX !== 'scroll' &&
                                (box.right > r.right + 1 ||
                                    box.left < r.left - 1)
                            ) {
                                out.push(`${node.tagName}.${node.className}`);
                            }

                            node = node.parentElement;
                        }

                        return out;
                    });
                    expect(broken, `at ${size.width}px`).toEqual([]);
                    expect(
                        await page.evaluate(
                            () =>
                                document.documentElement.scrollWidth -
                                document.documentElement.clientWidth,
                        ),
                        `the page widened at ${size.width}px`,
                    ).toBe(0);
                }
            });
        });
    }
});

test.describe('on a phone', () => {
    const FIELDS: [Area, string, string?][] = [
        ['admin', '/admin/employees/create'],
        ['admin', '/admin/expenses/petty-cash'],
        ['admin', '/admin/website-settings'],
        ['staff', '/staff/profile'],
        ['client', '/profile', 'Account Settings'],
    ];
    const PLAIN_PHONE: Record<string, string> = {
        '/admin/employees/create':
            'the phone fields (phone, emergency contact phone) of Employee/Form.tsx are type="text" without inputMode="tel"',
        '/admin/website-settings':
            'the phone and WhatsApp fields of WebsiteSettings/Index.tsx are type="text" without inputMode="tel"',
        '/staff/profile':
            'the phone and emergency contact phone fields of Staff/Profile.tsx are type="text" without inputMode="tel"',
    };

    for (const [area, path, tab] of FIELDS) {
        test.describe(`${area} ${path}`, () => {
            test.use({
                ...as(area),
                viewport: devices['iPhone 13'].viewport,
                hasTouch: true,
                isMobile: true,
            });

            test(`2.2.10 email, phone, amount and code fields of ${path} ask for the matching keyboard`, async ({
                page,
            }) => {
                // Proxy: the keyboard a phone opens follows the field's type and inputmode; those are checked.
                test.fail(path in PLAIN_PHONE, `Fault: ${PLAIN_PHONE[path]}`);
                await openForm(page, path, tab);
                const fields = await page.evaluate(() =>
                    [...document.querySelectorAll('main input')]
                        .filter((i) => i.getBoundingClientRect().width > 1)
                        .map((i) => {
                            const label = (
                                (i.labels?.[0]?.textContent ?? '') +
                                ' ' +
                                (i.getAttribute('aria-label') ?? '') +
                                ' ' +
                                i.id +
                                ' ' +
                                i.name +
                                ' ' +
                                (i.autocomplete ?? '')
                            ).toLowerCase();

                            return {
                                label: label.trim(),
                                type: i.type,
                                mode: i.inputMode,
                            };
                        }),
                );
                const wrong: string[] = [];
                let checked = 0;

                for (const f of fields) {
                    const kind = /e-?mail/.test(f.label)
                        ? 'email'
                        : /phone|mobile|whatsapp|\btel\b/.test(f.label)
                          ? 'tel'
                          : /amount|salary|price|bdt|fee/.test(f.label)
                            ? 'number'
                            : /\bcode\b|\bpin\b|one-time/.test(f.label) &&
                                !/employee|post|zip|country/.test(f.label)
                              ? 'code'
                              : null;

                    if (
                        !kind ||
                        ['checkbox', 'radio', 'file', 'hidden'].includes(f.type)
                    ) {
                        continue;
                    }

                    checked++;
                    const ok =
                        kind === 'email'
                            ? f.type === 'email' || f.mode === 'email'
                            : kind === 'tel'
                              ? f.type === 'tel' ||
                                ['tel', 'numeric'].includes(f.mode)
                              : kind === 'number'
                                ? f.type === 'number' ||
                                  ['decimal', 'numeric'].includes(f.mode)
                                : f.mode === 'numeric' || f.type === 'number';

                    if (!ok) {
                        wrong.push(
                            `${f.label}: ${kind} wanted, type=${f.type} inputmode=${f.mode || '-'}`,
                        );
                    }
                }

                test.info().annotations.push({
                    type: 'fields checked',
                    description: String(checked),
                });
                expect(checked).toBeGreaterThan(0);
                expect(wrong).toEqual([]);
            });

            test(`2.2.11 pressing into a field of ${path} on an iPhone does not zoom the page`, async ({
                page,
            }) => {
                // Proxy: iOS Safari zooms into a field whose text is smaller than 16px, unless the viewport forbids
                // zooming (maximum-scale=1). Both are read here; a real iPhone is not needed for that rule.
                test.fail(
                    true,
                    'Fault: CMS and portal fields are 15px (cms-glass/05-fields.css) and the viewport allows zoom, so iOS zooms in',
                );
                await openForm(page, path, tab);
                const viewport =
                    (await page
                        .locator('meta[name="viewport"]')
                        .getAttribute('content')) ?? '';

                if (/maximum-scale=1(\.0)?\b/.test(viewport)) {
                    return;
                }

                const small = await page.evaluate(() =>
                    [...document.querySelectorAll('input, textarea, select')]
                        .filter(
                            (el) =>
                                el.getBoundingClientRect().width > 1 &&
                                ![
                                    'checkbox',
                                    'radio',
                                    'file',
                                    'hidden',
                                    'range',
                                ].includes((el as HTMLInputElement).type),
                        )
                        .map((el) => ({
                            id:
                                el.id ||
                                el.getAttribute('aria-label') ||
                                el.tagName,
                            size: parseFloat(getComputedStyle(el).fontSize),
                        }))
                        .filter((f) => f.size < 16)
                        .map((f) => `${f.id} ${f.size}px`),
                );
                expect(small).toEqual([]);
            });
        });
    }
});
