import type { Locator, Page } from '@playwright/test';
import { mkdirSync, openSync, closeSync, ftruncateSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { as, expect, open, test } from './helpers';

/**
 * Chapter 2.4: checkboxes, switches, tabs, dates and files on real pages. Nothing here is saved: forms are filled
 * and left, a switch is put back, and every upload is one the server refuses (wrong order, wrong kind) or is cut off.
 */
test.use(as('admin'));

const PNG = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
    'base64',
);
const file = (name: string, mimeType: string, bytes = 2048, head = PNG) => ({
    name,
    mimeType,
    buffer: Buffer.concat([
        head,
        Buffer.alloc(Math.max(bytes - head.length, 0)),
    ]),
});

/** A large file on disk without taking the space (a sparse file). */
function bigFile(name: string, bytes: number) {
    const dir = join(tmpdir(), 'opticore-ch2-controls');
    mkdirSync(dir, { recursive: true });
    const path = join(dir, name);
    const fd = openSync(path, 'w');
    ftruncateSync(fd, bytes);
    closeSync(fd);

    return path;
}

/** What a control looks like now, as pixels. */
const look = (el: Locator) => el.screenshot({ animations: 'disabled' });

/* ----------------------------------------------------------------------------------------------------------------- */
/* 2.4.1 checkboxes                                                                                                  */
/* ----------------------------------------------------------------------------------------------------------------- */

type Box = {
    page: string;
    box: (p: Page) => Locator;
    text?: string;
    /** what to press first, when the box is in a window the page opens */
    before?: (p: Page) => Promise<void>;
};

const ADMIN_BOXES: Box[] = [
    {
        page: '/admin/users/create',
        box: (p) => p.locator('#perm-agency-overview'),
        text: 'Agency overview',
    },
    {
        page: '/admin/users/create',
        box: (p) => p.locator('#full_access'),
        text: 'Allow full access',
    },
    {
        page: '/admin/roles',
        before: (p) => p.getByRole('button', { name: 'New role' }).click(),
        box: (p) =>
            p
                .locator('[role="dialog"] label', {
                    hasText: /^\s*Employees\s*$/,
                })
                .first()
                .locator('input[type=checkbox]'),
        text: 'Employees',
    },
    {
        page: '/admin/employees/create',
        box: (p) =>
            p
                .locator('main label', { hasText: 'Li Wei' })
                .first()
                .locator('input[type=checkbox]'),
        text: 'Li Wei',
    },
    {
        // a row of a table: the box has a name but no text beside it
        page: '/admin/leads',
        box: (p) =>
            p.getByRole('checkbox', { name: 'Select all on this page' }),
    },
];

/** The text that belongs to the box: its <label for>, or the label around it. */
function textOf(p: Page, box: Locator, text: string) {
    const labels = p.locator('main label, [role="dialog"] label');

    return labels
        .filter({ has: box })
        .or(labels.filter({ hasText: text }))
        .first()
        .getByText(text, { exact: false })
        .first();
}

async function checkBoxes(page: Page, boxes: Box[]) {
    for (const b of boxes) {
        await open(page, b.page);
        await b.before?.(page);
        const box = b.box(page);
        await box.scrollIntoViewIfNeeded();
        await expect(box, b.page).toBeVisible();
        const start = await box.isChecked();
        const off = await look(box);

        await box.click();
        await expect(box).toBeChecked({ checked: !start });
        // the tick is drawn: the box looks different
        await page.waitForTimeout(400);
        expect(off.equals(await look(box)), `${b.page}: no tick drawn`).toBe(
            false,
        );

        if (b.text) {
            const words = textOf(page, box, b.text);
            await words.click();
            await expect(box, `${b.page}: its text`).toBeChecked({
                checked: start,
            });
            await words.click();
            await expect(box).toBeChecked({ checked: !start });
        }

        // the keyboard too
        await box.focus();
        await page.keyboard.press('Space');
        await expect(box).toBeChecked({ checked: start });
    }
}

test('2.4.1 a checkbox changes with a press on it and on its text, and its tick is drawn', async ({
    page,
}) => {
    test.setTimeout(90_000);
    await checkBoxes(page, ADMIN_BOXES);
});

test.describe('staff', () => {
    test.use(as('staff'));

    test('2.4.1 a checkbox in the staff portal changes with a press on it and on its text', async ({
        page,
    }) => {
        await checkBoxes(page, [
            {
                page: '/staff/leave',
                box: (p) => p.getByRole('checkbox', { name: /Half day/ }),
                text: 'Half day',
            },
        ]);
    });
});

/* ----------------------------------------------------------------------------------------------------------------- */
/* 2.4.2 switches                                                                                                    */
/* ----------------------------------------------------------------------------------------------------------------- */

test.describe('the client', () => {
    test.use(as('client'));

    test('2.4.2 a switch in the preferences differs on and off, and a reload keeps it', async ({
        page,
    }) => {
        const preferences = async () => {
            await open(page, '/profile?tab=preferences');
            await expect(
                page.getByRole('tab', { name: 'Preferences' }),
            ).toHaveAttribute('aria-selected', 'true');
        };
        await preferences();
        const switches = page.getByRole('switch');
        expect(await switches.count()).toBeGreaterThan(0);
        const names = await switches.evaluateAll((all) =>
            all.map((s) => s.getAttribute('aria-label') ?? ''),
        );

        for (const name of names) {
            const sw = () => page.getByRole('switch', { name, exact: true });
            const was = (await sw().getAttribute('aria-checked')) === 'true';
            const before = {
                pixels: await look(sw()),
                colour: await sw().evaluate((el) => getComputedStyle(el).color),
                icon: await sw().evaluate(
                    (el) =>
                        el.querySelector('svg')?.getAttribute('class') ?? '',
                ),
            };

            const flip = async (to: boolean) => {
                const saved = page.waitForResponse(
                    (r) =>
                        r.url().includes('/profile/preferences') &&
                        r.request().method() !== 'GET',
                );
                await sw().click();
                await saved;
                await expect(sw()).toHaveAttribute('aria-checked', String(to));
            };

            try {
                await flip(!was);
                // on and off differ in colour and in place (the knob is drawn on the other side)
                await page.waitForTimeout(400);
                expect(
                    await sw().evaluate((el) => getComputedStyle(el).color),
                    name,
                ).not.toBe(before.colour);
                expect(
                    await sw().evaluate(
                        (el) =>
                            el.querySelector('svg')?.getAttribute('class') ??
                            '',
                    ),
                    name,
                ).not.toBe(before.icon);
                expect(before.pixels.equals(await look(sw())), name).toBe(
                    false,
                );

                // kept after a reload
                await preferences();
                await expect(sw(), name).toHaveAttribute(
                    'aria-checked',
                    String(!was),
                );
            } finally {
                // put it back as it was
                if ((await sw().getAttribute('aria-checked')) !== String(was)) {
                    await flip(was);
                }
            }

            await preferences();
            await expect(sw()).toHaveAttribute('aria-checked', String(was));
        }
    });

    test('2.4.3 the tabs of the client profile', async ({ page }) => {
        await open(page, '/profile');
        await checkTabs(page, page.getByRole('tab'), 'aria-selected', () =>
            page.getByRole('tabpanel').first().innerText(),
        );
    });
});

/* ----------------------------------------------------------------------------------------------------------------- */
/* 2.4.3 tabs                                                                                                        */
/* ----------------------------------------------------------------------------------------------------------------- */

/** How a tab looks: the things that tell the chosen one apart. */
const style = (el: Locator) =>
    el.evaluate((t) => {
        const s = getComputedStyle(t);

        return [
            s.backgroundColor,
            s.backgroundImage,
            s.color,
            s.fontWeight,
            s.boxShadow,
            s.borderColor,
        ].join('|');
    });

/**
 * Presses every tab: only that one is marked chosen, it looks different from the others, and the panel changes.
 */
async function checkTabs(
    page: Page,
    tabs: Locator,
    attr: 'aria-selected' | 'aria-pressed',
    content: () => Promise<string>,
) {
    const n = await tabs.count();
    expect(n).toBeGreaterThan(1);
    const seen = new Set<string>();

    for (let i = 0; i < n; i++) {
        const tab = tabs.nth(i);
        await tab.click();
        await expect(tab).toHaveAttribute(attr, 'true');

        for (let j = 0; j < n; j++) {
            if (j !== i) {
                await expect(tabs.nth(j)).not.toHaveAttribute(attr, 'true');
            }
        }

        // the panel shows this tab's content
        await page.waitForTimeout(500);
        seen.add((await content()).trim());
        // unmistakable: the chosen tab is drawn unlike every other one
        await page.mouse.move(0, 0);
        const mine = await style(tab);

        for (let j = 0; j < n; j++) {
            if (j !== i) {
                expect(
                    await style(tabs.nth(j)),
                    `tab ${i} looks like tab ${j}`,
                ).not.toBe(mine);
            }
        }
    }

    expect(seen.size, 'every tab shows its own panel').toBe(n);
}

test('2.4.3 the tabs of the home videos: the list changes and the chosen tab is unmistakable', async ({
    page,
}) => {
    await open(page, '/admin/home-videos');
    await checkTabs(
        page,
        page.locator('main button[aria-pressed]', {
            hasText: /^(Reels|Swarm) \(/,
        }),
        'aria-pressed',
        () => page.locator('main p.text-sm').first().innerText(),
    );
});

test('2.4.3 the tabs of the notifications panel', async ({ page }) => {
    await open(page, '/admin');
    await page
        .getByRole('button', { name: /^Notifications/ })
        .first()
        .click();
    const kinds = page.getByRole('tablist', { name: 'Kind of notification' });
    await expect(
        page.getByRole('dialog', { name: 'Notifications' }),
    ).toBeVisible();
    // there is a tab for each kind only when there is more than one kind
    test.skip(
        !(await kinds.count()),
        'the notifications panel had one kind only',
    );
    await checkTabs(page, kinds.getByRole('tab'), 'aria-selected', () =>
        page.getByRole('tabpanel').first().innerText(),
    );
});

test('2.4.3 the views of the profit page: the table changes and the chosen view is unmistakable', async ({
    page,
}) => {
    // FAULT: on /admin/accounting/profit the five view buttons ("By service" ... "By department") all look the same:
    // the CMS glass button style paints over the chosen one's `bg-violet-500 text-white`
    // (resources/js/pages/Admin/Accounting/Profit.tsx, the VIEWS buttons), so only aria-pressed tells them apart.
    // Fix: mark the chosen one in a way the glass keeps (the selection pill other CMS tab rows use, or a class the
    // glass buttons honour for aria-pressed="true").
    test.fail();
    await open(page, '/admin/accounting/profit');
    await checkTabs(
        page,
        page.locator('main button[aria-pressed]', { hasText: /^By / }),
        'aria-pressed',
        () => page.locator('main table thead').innerText(),
    );
});

test.describe('staff tabs', () => {
    test.use(as('staff'));

    test('2.4.3 the tabs of a project room in the staff portal', async ({
        page,
    }) => {
        await open(page, '/staff/rooms');
        const tabs = page.locator('main button[aria-pressed]', {
            hasText: /^(With the client|Internal)/,
        });

        if (!(await tabs.count())) {
            // the room list: open the first room
            await page.locator('main a[href*="/staff/rooms/"]').first().click();
        }

        await expect(tabs.first()).toBeVisible();
        // the chosen tab decides which messages show and what the message box offers
        await checkTabs(page, tabs, 'aria-pressed', async () => {
            const box = page.getByRole('textbox', { name: 'Message' });

            return `${await box.getAttribute('placeholder')}`;
        });
    });
});

/* ----------------------------------------------------------------------------------------------------------------- */
/* 2.4.4 dates, months, times on real pages (the component itself: GlassDate.test.tsx)                               */
/* ----------------------------------------------------------------------------------------------------------------- */

const picker = (p: Page) => p.locator('.gd-sheet');

async function pickerOpen(p: Page) {
    await expect(picker(p)).toHaveCount(1);
    await expect
        .poll(() => picker(p).evaluate((el) => el.style.pointerEvents), {
            timeout: 15_000,
        })
        .toBe('auto');
}

async function pickerClosed(p: Page) {
    await expect(picker(p)).toHaveCount(0, { timeout: 15_000 });
}

type DateField = {
    page: string;
    input: (p: Page) => Locator;
    /** chooses something in the open picker, and says what the field must then hold */
    choose: (p: Page) => Promise<RegExp>;
};

const day15 = async (p: Page) => {
    await picker(p)
        .locator('.gd-cell[data-other="false"]', { hasText: /^15$/ })
        .click();

    return /^\d{4}-\d{2}-15$/;
};

const ADMIN_DATES: DateField[] = [
    {
        page: '/admin/leads/reports',
        input: (p) => p.getByLabel('From', { exact: true }),
        choose: day15,
    },
    {
        page: '/admin/leads/reports',
        input: (p) => p.locator('main input[type=month]'),
        choose: async (p) => {
            await picker(p).getByRole('button', { name: 'Mar' }).click();

            return /^\d{4}-03$/;
        },
    },
    {
        page: '/admin/attendance',
        input: (p) => p.locator('#office_start'),
        choose: async (p) => {
            await picker(p)
                .getByRole('listbox')
                .first()
                .getByRole('option', { name: '7', exact: true })
                .click();

            return /^07:\d{2}$/;
        },
    },
];

async function checkDates(page: Page, fields: DateField[]) {
    for (const f of fields) {
        await open(page, f.page);
        const input = f.input(page);
        await input.scrollIntoViewIfNeeded();
        const was = await input.inputValue();
        const box = (await input.boundingBox())!;

        // the mouse: the theme's picker opens out of the field, and what is chosen lands in the field
        await input.click();
        await pickerOpen(page);
        const panel = (await picker(page).boundingBox())!;
        expect(panel.width, f.page).toBeGreaterThan(200);
        expect(
            Math.abs(panel.y - box.y) < 40 ||
                Math.abs(panel.y + panel.height - (box.y + box.height)) < 40 ||
                (panel.y <= box.y && panel.y + panel.height >= box.y),
            `${f.page}: opens at its field`,
        ).toBe(true);
        const wanted = await f.choose(page);
        await expect(input).toHaveValue(wanted);

        // time columns stay open until Done; the others close by themselves
        if (await picker(page).count()) {
            await page.keyboard.press('Escape');
        }

        await pickerClosed(page);

        // the keyboard: Alt+ArrowDown opens it, Escape closes it and changes nothing
        await input.fill(was).catch(() => undefined);
        const now = await input.inputValue();
        await input.focus();
        await page.keyboard.press('Alt+ArrowDown');
        await pickerOpen(page);
        await page.keyboard.press('Escape');
        await pickerClosed(page);
        await expect(input).toHaveValue(now);
        await expect(input).toBeFocused();
    }
}

test('2.4.4 date, month and time fields open the theme picker, by mouse and keyboard, and take the choice', async ({
    page,
}) => {
    test.setTimeout(90_000);
    await checkDates(page, ADMIN_DATES);
});

test.describe('by touch', () => {
    test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

    test('2.4.4 on a touch screen a tap on a date field opens the theme picker, and a tap chooses', async ({
        page,
    }) => {
        await open(page, '/admin/leads/reports');
        const input = page.getByLabel('From', { exact: true });
        await input.scrollIntoViewIfNeeded();
        // on a touch screen the whole field is the picker's button
        const box = (await input.boundingBox())!;
        await page.touchscreen.tap(
            box.x + box.width / 2,
            box.y + box.height / 2,
        );
        await pickerOpen(page);
        await picker(page)
            .locator('.gd-cell[data-other="false"]', { hasText: /^12$/ })
            .tap();
        await expect(input).toHaveValue(/^\d{4}-\d{2}-12$/);
        await pickerClosed(page);
    });
});

/* ----------------------------------------------------------------------------------------------------------------- */
/* 2.4.5 an end before the start                                                                                     */
/* ----------------------------------------------------------------------------------------------------------------- */

/** Types a date into the browser's own field (the picker is tested above). */
async function typeDate(input: Locator, iso: string) {
    await input.evaluate((el, v) => {
        const set = Object.getOwnPropertyDescriptor(
            HTMLInputElement.prototype,
            'value',
        )!.set!;
        set.call(el, v);
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
    }, iso);
}

/** The message must sit at the field: below it or beside it, within a short distance. */
async function messageAt(page: Page, field: Locator, text: RegExp) {
    const message = page.getByText(text).first();
    await expect(message).toBeVisible();
    const f = (await field.boundingBox())!;
    const m = (await message.boundingBox())!;
    expect(m.y, 'the message is at the field').toBeGreaterThanOrEqual(f.y - 40);
    expect(m.y).toBeLessThan(f.y + f.height + 60);
}

test.describe('staff dates', () => {
    test.use(as('staff'));

    test('2.4.5 a leave request whose last day is before its first day gets a clear message at the field', async ({
        page,
    }) => {
        await open(page, '/staff/leave');
        const mine = await page.locator('main section li').count();
        await typeDate(page.locator('#from_date'), '2031-03-10');
        await typeDate(page.locator('#to_date'), '2031-03-05');
        await page.getByRole('button', { name: 'Send request' }).click();
        await messageAt(
            page,
            page.locator('#to_date'),
            /last day cannot be before the first day/i,
        );
        // nothing was sent
        await expect(page.locator('main section li')).toHaveCount(mine);
    });
});

test('2.4.5 a CMS date range whose end is before its start says so at the field', async ({
    page,
}) => {
    // FAULT: the date ranges of the CMS filters accept an end before the start without a word: the lead reports
    // (From/To) and the leads list (Added from/Added until) just show an empty result, and the To field has no `min`
    // either. Fix: give the end field min={start} (GlassDate already refuses days outside min) and show a line such as
    // "The end is before the start" under it.
    test.fail();

    for (const [path, from, to] of [
        ['/admin/leads/reports', 'From', 'To'],
        ['/admin/leads', 'Added from', 'Added until'],
    ] as const) {
        await open(page, path);
        const start = page.getByLabel(from, { exact: true });
        const end = page.getByLabel(to, { exact: true });
        await typeDate(start, '2026-12-20');
        await page.waitForLoadState('networkidle');
        await typeDate(end, '2026-12-01');
        await page.waitForLoadState('networkidle');
        const refused = await end.evaluate(
            (el) => (el as HTMLInputElement).min >= '2026-12-20',
        );

        if (!refused) {
            await messageAt(page, end, /before|after|earlier|later/i);
        }
    }
});

/* ----------------------------------------------------------------------------------------------------------------- */
/* 2.4.6 to 2.4.9 files                                                                                              */
/* ----------------------------------------------------------------------------------------------------------------- */

test('2.4.6 a file chosen with the button shows its name and size, and can be taken away', async ({
    page,
}) => {
    await open(page, '/admin/tasks/create');
    const input = page.getByLabel(/^Attachments/);
    await input.setInputFiles([
        file('brief.pdf', 'application/pdf', 150 * 1024),
        file('notes.txt', 'text/plain', 3 * 1024 * 1024),
    ]);
    const rows = page.locator('main li', {
        has: page.getByRole('button', { name: 'Delete' }),
    });
    await expect(rows).toHaveCount(2);
    await expect(rows.nth(0)).toContainText('brief.pdf');
    await expect(rows.nth(0)).toContainText('150.0 KB');
    await expect(rows.nth(1)).toContainText('notes.txt');
    await expect(rows.nth(1)).toContainText('3.0 MB');
    await expect(page.getByText(/Total: 3\.1 MB/)).toBeVisible();

    await rows.nth(0).getByRole('button', { name: 'Delete' }).click();
    await expect(rows).toHaveCount(1);
    await expect(rows.first()).toContainText('notes.txt');
    await rows.first().getByRole('button', { name: 'Delete' }).click();
    await expect(rows).toHaveCount(0);
});

test('2.4.6 the other upload areas also show the size and a named way to take the file away', async ({
    page,
}) => {
    // FAULT: the offer broadcast (resources/js/pages/Admin/Subscription/OfferEmail.tsx) shows the image's name but not
    // its size, and its remove button is named "Close" instead of something like "Remove image". Fix: show
    // the size beside {data.image?.name} and name the button "Remove image".
    test.fail();
    await open(page, '/admin/subscriptions/offer-email');
    await page
        .locator('#subscription-offer-email-offer-image')
        .setInputFiles(file('offer.png', 'image/png', 200 * 1024));
    await expect(page.getByText('offer.png')).toBeVisible();
    await expect(page.getByText(/200(\.0)? KB/)).toBeVisible({ timeout: 2000 });
    await expect(
        page.getByRole('button', { name: /remove|take away|delete/i }),
    ).toBeVisible();
});

/** Drops files on an element the way a browser does when files are dragged onto it from the desktop. */
async function dropFiles(
    target: Locator,
    files: { name: string; mimeType: string; buffer: Buffer }[],
) {
    const data = await target.evaluateHandle(
        (_, list) => {
            const dt = new DataTransfer();

            for (const f of list) {
                dt.items.add(
                    new File([new Uint8Array(f.bytes)], f.name, {
                        type: f.mimeType,
                    }),
                );
            }

            return dt;
        },
        files.map((f) => ({
            name: f.name,
            mimeType: f.mimeType,
            bytes: [...f.buffer],
        })),
    );

    for (const type of ['dragenter', 'dragover', 'drop']) {
        await target.dispatchEvent(type, { dataTransfer: data });
    }
}

test('2.4.7 a file dragged onto an upload area is taken as if it was chosen', async ({
    page,
}) => {
    await open(page, '/admin/subscriptions/offer-email');
    const zone = page
        .locator('#subscription-offer-email-offer-image')
        .locator('..');
    await expect(zone).toBeVisible();

    // while a file is over it, the area shows that it will take it
    const before = await zone.getAttribute('class');
    await zone.dispatchEvent('dragover');
    await expect(zone).not.toHaveAttribute('class', before ?? '');

    await dropFiles(zone, [file('dropped-offer.png', 'image/png', 4096)]);
    await expect(page.getByText('dropped-offer.png')).toBeVisible();
    await expect(page.getByRole('img', { name: 'Preview' })).toBeVisible();

    // and it can be taken away again, which brings the area back
    await page.getByRole('button', { name: 'Close' }).click();
    await expect(page.getByText(/Drop image here/)).toBeVisible();
});

test('2.4.8 a file that is too large is refused with the limit named', async ({
    page,
}) => {
    await open(page, '/admin/tasks/create');
    await page
        .getByLabel(/^Attachments/)
        .setInputFiles(bigFile('too-large.mp4', 301 * 1024 * 1024));
    await expect(page.getByText(/exceeds 300 MB/)).toBeVisible();
    await expect(
        page.getByRole('button', { name: 'Save Task' }),
    ).toBeDisabled();
    // taking it away clears the refusal
    await page
        .locator('main li')
        .getByRole('button', { name: 'Delete' })
        .click();
    await expect(page.getByText(/exceeds 300 MB/)).toHaveCount(0);
});

test.describe('staff files', () => {
    test.use(as('staff'));

    test('2.4.8 an expense receipt of the wrong kind, or too large, is refused with the kinds or the limit named', async ({
        page,
    }) => {
        test.setTimeout(90_000);

        for (const [chosen, message] of [
            [
                file(
                    'receipt.exe',
                    'application/x-msdownload',
                    4096,
                    Buffer.from('MZ'),
                ),
                /jpg, jpeg, png, pdf/i,
            ],
            [
                { path: bigFile('receipt.pdf', 11 * 1024 * 1024) },
                /10\s?(240 ?kilobytes|MB)/i,
            ],
        ] as const) {
            await open(page, '/staff/expenses');
            const claims = await page.locator('main li, main tbody tr').count();
            await page.locator('#amount').fill('12');
            await typeDate(page.locator('#spent_on'), '2026-12-01');
            await page.locator('#desc').fill('ch2 refused receipt');
            await page
                .locator('#receipt')
                .setInputFiles('path' in chosen ? chosen.path : chosen);
            await page.getByRole('button', { name: 'Send claim' }).click();
            await expect(page.getByText(message).first()).toBeVisible({
                timeout: 20_000,
            });
            // nothing was sent
            await expect(page.locator('main li, main tbody tr')).toHaveCount(
                claims,
            );
        }
    });
});

test('2.4.8 an offer image of the wrong kind is refused with the allowed kinds named', async ({
    page,
}) => {
    // FAULT: the offer broadcast (resources/js/pages/Admin/Subscription/OfferEmail.tsx, handleFile) drops a file that
    // is not an image without a word, chosen or dragged. Fix: show "Only PNG, JPG or WEBP images" (and the same for a
    // file over 5 MB) instead of returning silently.
    test.fail();
    await open(page, '/admin/subscriptions/offer-email');
    await page
        .locator('#subscription-offer-email-offer-image')
        .setInputFiles(
            file('offer.txt', 'text/plain', 512, Buffer.from('hello')),
        );
    await expect(page.getByText(/PNG.*JPG.*WEBP/i).nth(1)).toBeVisible({
        timeout: 3000,
    });
});

/** Opens the Add dialog of the reels and chooses a big "video" the server will refuse (it is really a PNG). */
async function slowUpload(page: Page) {
    await open(page, '/admin/home-videos');
    await page
        .getByRole('button', { name: /^Add a video to the reels/ })
        .click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await dialog.locator('#hv-title').fill('ch2 slow line (refused)');
    await dialog
        .locator('#hv-file')
        .setInputFiles(file('slow-line.mp4', 'video/mp4', 3 * 1024 * 1024));

    // a slow line: about 100 KB a second up
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', {
        offline: false,
        latency: 0,
        downloadThroughput: -1,
        uploadThroughput: 100 * 1024,
    });
    await dialog.getByRole('button', { name: 'Upload video' }).click();

    return { dialog, cdp };
}

/** Cuts the line, so the upload never arrives, and checks that nothing was added. */
async function cutOff(
    page: Page,
    cdp: Awaited<ReturnType<typeof slowUpload>>['cdp'],
) {
    if (!page.isClosed()) {
        await cdp.send('Network.emulateNetworkConditions', {
            offline: true,
            latency: 0,
            downloadThroughput: -1,
            uploadThroughput: -1,
        });
        await page.waitForTimeout(500);
        await cdp.send('Network.emulateNetworkConditions', {
            offline: false,
            latency: 0,
            downloadThroughput: -1,
            uploadThroughput: -1,
        });
    }

    const check = page.isClosed() ? await page.context().newPage() : page;
    await open(check, '/admin/home-videos');
    await expect(check.getByText('ch2 slow line (refused)')).toHaveCount(0);
}

test('2.4.9 a large upload on a slow line shows its progress', async ({
    page,
}) => {
    const { dialog, cdp } = await slowUpload(page);

    try {
        const width = () =>
            dialog
                .locator('.bg-gradient-to-r.from-violet-500')
                .evaluate((el) => parseFloat((el as HTMLElement).style.width));
        await expect.poll(width, { timeout: 15_000 }).toBeGreaterThan(0);
        const first = await width();
        await expect.poll(width, { timeout: 15_000 }).toBeGreaterThan(first);
        expect(await width()).toBeLessThan(100);
        // the button shows that it is busy, so it cannot be sent twice
        await expect(
            dialog.getByRole('button', { name: 'Upload video' }),
        ).toBeDisabled();
    } finally {
        await cutOff(page, cdp);
    }
});

test('2.4.9 leaving the page during a slow upload is not silent', async ({
    page,
}) => {
    // FAULT: nothing guards an upload in progress: there is no beforeunload handler (and no Inertia `before` check)
    // in resources/js/pages/Admin/HomeVideos/Index.tsx or anywhere else, so closing or reloading the tab mid-upload
    // drops it without a word. Fix: while `progress` is set, add a beforeunload handler (and ask on router `before`).
    // The progress bar also has no role="progressbar" or number for a screen reader.
    test.fail();
    test.setTimeout(120_000);
    const { dialog, cdp } = await slowUpload(page);

    try {
        await expect(
            dialog.locator('.bg-gradient-to-r.from-violet-500'),
        ).toHaveCount(1, { timeout: 15_000 });
        let asked = false;
        page.on('dialog', async (d) => {
            asked = d.type() === 'beforeunload';
            await d.dismiss();
        });
        // closing the tab: the browser asks first if the page asked it to
        await page.close({ runBeforeUnload: true });
        await expect
            .poll(() => asked || page.isClosed(), { timeout: 5000 })
            .toBe(true);
        await new Promise((done) => setTimeout(done, 1000));
        expect(asked, 'the browser asked before leaving').toBe(true);
    } finally {
        await cutOff(page, cdp);
    }
});

/* ----------------------------------------------------------------------------------------------------------------- */
/* 2.4.10 the icon picker                                                                                            */
/* ----------------------------------------------------------------------------------------------------------------- */

test('2.4.10 the icon picker: search works, the chosen icon shows on the form, "Show more" adds icons', async ({
    page,
}) => {
    await open(page, '/admin/categories/create');
    const field = page.locator('main button[aria-haspopup="listbox"]').first();
    await expect(field).toHaveText(/No icon \(choose one\)/);
    await field.click();
    const grid = page.getByRole('listbox', { name: 'Icons' });
    await expect(grid).toBeVisible();
    const icons = grid.locator('[role=option][aria-label]');
    await expect(icons).toHaveCount(150);
    const search = page.getByRole('searchbox', { name: 'Search icons' });
    await expect(search).toBeFocused();

    // Show more adds the next page of icons
    const more = page.getByRole('button', { name: /^Show more \(\d+ more\)/ });
    const left = Number(
        (await more.textContent())!.match(/\((\d+) more\)/)![1],
    );
    await more.click();
    await expect(icons).toHaveCount(150 + Math.min(150, left));

    // search: every icon shown matches all the words
    await search.fill('video');
    await expect.poll(() => icons.count()).toBeGreaterThan(0);
    const found = await icons.evaluateAll((all) =>
        all.map((i) => i.getAttribute('aria-label') ?? ''),
    );
    expect(found.length).toBeLessThan(150);

    for (const name of found) {
        expect(name.toLowerCase()).toContain('video');
    }

    await search.fill('no such icon here');
    await expect(page.getByText(/No icon matches/)).toBeVisible();

    // choose one: the panel closes, the field names it and draws it
    await search.fill('video');
    const pick = found[0];
    await grid.getByRole('option', { name: pick, exact: true }).click();
    await expect(grid).toHaveCount(0);
    await expect(field).toBeFocused();
    await expect(field).toContainText(pick);
    expect(
        await field.evaluate((b) =>
            b.querySelector('svg path, svg circle, svg rect, svg line') ? 1 : 0,
        ),
    ).toBe(1);

    // Escape closes the panel without changing the choice
    await field.click();
    await expect(grid).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(grid).toHaveCount(0);
    await expect(field).toContainText(pick);
});
