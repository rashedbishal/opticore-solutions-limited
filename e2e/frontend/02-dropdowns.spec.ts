import type { Locator, Page } from '@playwright/test';
import { as, expect, open, test } from './helpers';

/**
 * Chapter 2.3: the glass dropdown (resources/js/cms-glass/GlassSelect.tsx) on real pages. Its list is drawn in a
 * portal (.gs-sheet) that swells out of the field; it ignores the pointer until it has landed, so every step waits
 * for that.
 */
test.use(as('admin'));

type Field = { page: string; name: string; field: (p: Page) => Locator };

const byLabel =
    (label: string) =>
    (p: Page): Locator =>
        p.locator(
            `main button[aria-haspopup="listbox"][aria-label="${label}"]`,
        );
const byId =
    (id: string) =>
    (p: Page): Locator =>
        p.locator(`main button[aria-haspopup="listbox"]#${id}`);

/** Dropdowns on several pages: filters (the leads, orders and tasks lists) and a form (a new employee). */
const FIELDS: Field[] = [
    {
        page: '/admin/leads',
        name: 'lead status filter',
        field: byLabel('Status'),
    },
    {
        page: '/admin/leads',
        name: 'lead priority filter',
        field: byLabel('Priority'),
    },
    {
        page: '/admin/leads',
        name: 'lead owner filter',
        field: byLabel('Assigned to'),
    },
    {
        page: '/admin/orders',
        name: 'order status filter',
        field: byLabel('Status'),
    },
    {
        page: '/admin/tasks',
        name: 'task status filter',
        field: byLabel('Status'),
    },
    {
        page: '/admin/employees/create',
        name: 'department',
        field: byId('department_id'),
    },
    {
        page: '/admin/employees/create',
        name: 'designation',
        field: byId('designation_id'),
    },
    {
        page: '/admin/employees/create',
        name: 'employment type',
        field: byId('employment_type_id'),
    },
    {
        page: '/admin/employees/create',
        name: 'blood group',
        field: byId('blood_group'),
    },
];

/** Form fields only: choosing in them changes nothing on the server. */
const FORM = FIELDS.filter((f) => f.page === '/admin/employees/create');

const sheet = (p: Page) => p.locator('.gs-sheet:not(.gd-sheet)');
const options = (p: Page) => sheet(p).locator('[role=option]');

/**
 * The list takes the pointer (it is nearly open). Headless Chrome draws the glass slowly, and the movement is
 * simulated per frame, so this can take a few seconds.
 */
async function landed(p: Page) {
    await expect(sheet(p)).toHaveCount(1);
    await expect
        .poll(() => sheet(p).evaluate((el) => el.style.pointerEvents), {
            timeout: 15_000,
        })
        .toBe('auto');
}

/** The list has stopped moving: its inner list has no transform left and scrolls. */
async function settled(p: Page) {
    await landed(p);
    await expect
        .poll(
            () =>
                sheet(p).evaluate(
                    (el) =>
                        el.querySelector<HTMLElement>('.gs-sheet-list')?.style
                            .transform ?? 'x',
                ),
            { timeout: 30_000 },
        )
        .toBe('');
}

async function closed(p: Page) {
    await expect(sheet(p)).toHaveCount(0, { timeout: 15_000 });
}

async function openWithMouse(p: Page, field: Locator) {
    await field.scrollIntoViewIfNeeded();
    await field.click();
    await landed(p);
}

const labels = (p: Page) =>
    options(p).evaluateAll((all) =>
        all.map((o) => o.textContent?.trim() ?? ''),
    );
const activeLabel = (p: Page) =>
    sheet(p)
        .locator('[role=option][data-active="true"]')
        .evaluate((o) => o.textContent?.trim() ?? '');
const shown = (field: Locator) =>
    field.locator('.gs-value').evaluate((v) => v.textContent?.trim() ?? '');

test('2.3.1 a dropdown swells open out of its field, and the chosen option is marked', async ({
    page,
}) => {
    test.setTimeout(120_000);

    for (const f of FIELDS) {
        await open(page, f.page);
        const field = f.field(page);
        await field.scrollIntoViewIfNeeded();
        const box = (await field.boundingBox())!;
        const before = await shown(field);

        // follow the list frame by frame from the press until it has landed
        const frames = await field.evaluate(
            (btn) =>
                new Promise<{ x: number; y: number; w: number; h: number }[]>(
                    (done) => {
                        const out: {
                            x: number;
                            y: number;
                            w: number;
                            h: number;
                        }[] = [];
                        (btn as HTMLButtonElement).click();
                        const t0 = performance.now();
                        const step = () => {
                            const el =
                                document.querySelector<HTMLElement>(
                                    '.gs-sheet',
                                );

                            if (el && el.style.visibility === 'visible') {
                                const r = el.getBoundingClientRect();
                                out.push({
                                    x: r.left,
                                    y: r.top,
                                    w: r.width,
                                    h: r.height,
                                });
                            }

                            if (performance.now() - t0 < 1500) {
                                requestAnimationFrame(step);
                            } else {
                                done(out);
                            }
                        };
                        requestAnimationFrame(step);
                    },
                ),
        );
        await landed(page);

        expect(frames.length, f.name).toBeGreaterThan(5);
        // it starts as a drop inside the field, no larger than the field ...
        const first = frames[0];
        expect(first.w, `${f.name}: first frame width`).toBeLessThanOrEqual(
            box.width + 2,
        );
        expect(first.h, `${f.name}: first frame height`).toBeLessThanOrEqual(
            box.height + 2,
        );
        expect(first.x + first.w / 2).toBeGreaterThan(box.x - 1);
        expect(first.x + first.w / 2).toBeLessThan(box.x + box.width + 1);
        // ... swells to more than the field ...
        const biggest = Math.max(...frames.map((r) => r.w * r.h));
        expect(biggest, f.name).toBeGreaterThan(box.width * box.height * 1.8);
        // ... and comes to rest at least as wide as the field, on the field's own top or bottom edge
        await page.mouse.move(1, 1);
        await expect
            .poll(
                async () => {
                    const r = (await sheet(page).boundingBox())!;

                    return (
                        r.width >= box.width - 1 &&
                        r.height > box.height &&
                        Math.abs(r.x - box.x) < 10 &&
                        (Math.abs(r.y - box.y) < 4 ||
                            Math.abs(r.y + r.height - (box.y + box.height)) < 4)
                    );
                },
                { message: `${f.name}: opens from its field`, timeout: 30_000 },
            )
            .toBe(true);

        // one option is marked as chosen: the one the field shows, in bold
        const chosen = sheet(page).locator(
            '[role=option][aria-selected="true"]',
        );
        await expect(chosen, f.name).toHaveCount(1);
        await expect(chosen).toHaveText(before);
        // move the keyboard highlight away from it, so that only "chosen" draws it
        await page.keyboard.press('End');
        await page.mouse.move(0, 0);
        const weights = await options(page).evaluateAll((all) =>
            all.map((o) => ({
                chosen: o.getAttribute('aria-selected') === 'true',
                active: o.getAttribute('data-active') === 'true',
                weight: Number(getComputedStyle(o).fontWeight),
            })),
        );
        const mark = weights.find((w) => w.chosen)!;
        const plain = weights.filter((w) => !w.chosen && !w.active);

        if (!mark.active) {
            expect(mark.weight, f.name).toBeGreaterThanOrEqual(600);
        }

        for (const o of plain) {
            expect(o.weight, f.name).toBeLessThan(mark.weight);
        }

        await page.keyboard.press('Escape');
        await closed(page);
    }
});

test('2.3.2 Enter opens, the arrows move, Enter chooses, and the keyboard is back on the field', async ({
    page,
}) => {
    test.setTimeout(90_000);
    await open(page, '/admin/employees/create');

    for (const f of FORM) {
        const field = f.field(page);
        await field.scrollIntoViewIfNeeded();
        await field.focus();
        await page.keyboard.press('Enter');
        await landed(page);
        // the keyboard is in the list
        expect(
            await page.evaluate(() =>
                document.activeElement?.classList.contains('gs-sheet'),
            ),
            f.name,
        ).toBe(true);

        const all = await labels(page);
        const start = all.indexOf(await activeLabel(page));
        await page.keyboard.press('ArrowDown');
        await page.keyboard.press('ArrowDown');
        await page.keyboard.press('ArrowUp');
        const wanted = all[Math.min(start + 1, all.length - 1)];
        expect(await activeLabel(page), f.name).toBe(wanted);

        await page.keyboard.press('Enter');
        await closed(page);
        expect(await shown(field), f.name).toBe(wanted);
        await expect(field, `${f.name}: focus back on the field`).toBeFocused();

        // the arrow keys on the field open it too, Home and End reach both ends
        await page.keyboard.press('ArrowDown');
        await landed(page);
        await page.keyboard.press('End');
        expect(await activeLabel(page)).toBe(all.at(-1));
        await page.keyboard.press('Home');
        expect(await activeLabel(page)).toBe(all[0]);
        await page.keyboard.press('Escape');
        await closed(page);
    }

    // a filter: the choice is taken by the page (the address carries it)
    await open(page, '/admin/leads');
    const status = byLabel('Status')(page);
    await status.focus();
    await page.keyboard.press('Enter');
    await landed(page);
    await page.keyboard.press('ArrowDown');
    const wanted = await activeLabel(page);
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/status/);
    await expect.poll(() => shown(status)).toBe(wanted);
});

test('2.3.3 typing the first letter of an option finds it, and pressing it again finds the next', async ({
    page,
}) => {
    await open(page, '/admin/employees/create');
    const field = byId('designation_id')(page);
    await openWithMouse(page, field);
    const all = await labels(page);

    for (const letter of ['e', 'l', 's', 'a']) {
        await page.keyboard.press(letter);
        const hit = await activeLabel(page);
        expect(hit.toLowerCase().startsWith(letter), `${letter}: ${hit}`).toBe(
            true,
        );
        // the same letter again goes to the next option with that letter
        const same = all.filter((l) => l.toLowerCase().startsWith(letter));

        if (same.length > 1) {
            await page.keyboard.press(letter);
            const next = await activeLabel(page);
            expect(next.toLowerCase().startsWith(letter)).toBe(true);
            expect(next).not.toBe(hit);
        }
    }

    await page.keyboard.press('Escape');
    await closed(page);
});

test('2.3.3 typing the first letters of an option (two or more) finds it', async ({
    page,
}) => {
    // FAULT: GlassSelect jumps on each letter on its own (resources/js/cms-glass/GlassSelect.tsx, the `e.key.length
    // === 1` branch of the list's onKeyDown); it keeps no typed word, so "le" goes to "Editor" instead of
    // "Lead Engineer", and "sa" in the long people list to the first "A…" name. Fix: keep the letters typed within
    // about 500 ms and match the option that starts with all of them.
    test.fail();
    await open(page, '/admin/employees/create');

    for (const [id, typed, wanted] of [
        ['designation_id', 'le', /^Lead Engineer/],
        ['reports_to_employee_id', 'sab', /^Sabrina/],
        ['department_id', 'vi', /^Video/],
    ] as const) {
        const field = byId(id)(page);
        await openWithMouse(page, field);
        await page.keyboard.type(typed, { delay: 60 });
        expect(await activeLabel(page), `${id}: "${typed}"`).toMatch(wanted);
        await page.keyboard.press('Escape');
        await closed(page);
    }
});

test('2.3.4 Escape and a press outside close the dropdown and change nothing', async ({
    page,
}) => {
    test.setTimeout(240_000);

    for (const f of FIELDS) {
        await open(page, f.page);
        const field = f.field(page);
        const url = page.url();
        const before = await shown(field);

        // Escape, after moving the highlight: closed, nothing chosen, the keyboard back on the field
        await openWithMouse(page, field);
        await page.keyboard.press('ArrowDown');
        await page.keyboard.press('Escape');
        await closed(page);
        expect(await shown(field), f.name).toBe(before);
        await expect(field, f.name).toBeFocused();

        // a press outside, on an empty part of the page
        await openWithMouse(page, field);
        await page.keyboard.press('ArrowDown');
        await page.locator('main h1').first().click();
        await closed(page);
        expect(await shown(field), f.name).toBe(before);
        expect(page.url(), f.name).toBe(url);
        await expect(field).toHaveAttribute('aria-expanded', 'false');
    }
});

test.describe('where the list lands', () => {
    // the movement is skipped (prefers-reduced-motion), so the list lands at once: headless Chrome draws the glass slowly
    test.use({ reducedMotion: 'reduce' });

    test('2.3.5 a dropdown near the bottom of the screen opens upward or scrolls, and every option can be reached', async ({
        page,
    }) => {
        test.setTimeout(90_000);

        for (const size of [
            { width: 1440, height: 900 },
            { width: 375, height: 667 },
        ]) {
            await page.setViewportSize(size);
            await open(page, '/admin/employees/create');

            for (const id of [
                'blood_group',
                'reports_to_employee_id',
                'designation_id',
            ]) {
                const field = byId(id)(page);
                await field.scrollIntoViewIfNeeded();
                // put the field 24 px above the bottom edge
                await field.evaluate((el) => {
                    const r = el.getBoundingClientRect();
                    window.scrollBy(0, r.bottom - (innerHeight - 24));
                });
                let box = (await field.boundingBox())!;

                // the page cannot scroll further: make the screen end just below the field instead
                if (size.height - (box.y + box.height) > 60) {
                    await page.setViewportSize({
                        width: size.width,
                        height: Math.round(box.y + box.height + 24),
                    });
                    box = (await field.boundingBox())!;
                }

                const height = page.viewportSize()!.height;
                // too little room below the field for the list
                expect(height - (box.y + box.height)).toBeLessThan(60);

                await field.click();
                await settled(page);
                const panel = (await sheet(page).boundingBox())!;
                const where = `${id} at ${size.width}x${size.height}`;
                // the whole panel is on the screen
                expect(panel.y, where).toBeGreaterThanOrEqual(0);
                expect(panel.y + panel.height, where).toBeLessThanOrEqual(
                    height + 1,
                );

                // the last option can be scrolled to and pressed
                const all = await labels(page);
                const last = options(page).last();
                await last.scrollIntoViewIfNeeded();
                await expect(last).toBeInViewport({ ratio: 0.9 });
                await last.click();
                await closed(page);
                expect(await shown(field), where).toBe(all.at(-1));
                await page.setViewportSize(size);
            }
        }
    });
});

test.describe('a phone on its side', () => {
    test.use({
        viewport: { width: 844, height: 390 },
        reducedMotion: 'reduce',
    });

    /** Opens the list of people (more than 30) and puts the mouse over it. */
    async function longList(page: Page) {
        await open(page, '/admin/employees/create');
        const field = byId('reports_to_employee_id')(page);
        await field.scrollIntoViewIfNeeded();
        await field.click();
        await settled(page);
        const list = sheet(page).locator('.gs-sheet-list');
        const box = (await list.boundingBox())!;
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);

        return { field, list };
    }

    test('2.3.6 a list of more than 30 options scrolls inside; the page behind does not move', async ({
        page,
    }) => {
        const { field, list } = await longList(page);
        const all = await labels(page);
        expect(all.length).toBeGreaterThan(30);

        const sizes = await list.evaluate((el) => ({
            scroll: el.scrollHeight,
            client: el.clientHeight,
            overflow: getComputedStyle(el).overflowY,
        }));
        expect(sizes.scroll).toBeGreaterThan(sizes.client);
        expect(sizes.overflow).toBe('auto');
        expect((await sheet(page).boundingBox())!.height).toBeLessThanOrEqual(
            390,
        );

        // turn the wheel less than the list can scroll: only the list moves
        const pageBefore = await page.evaluate(() => scrollY);
        await page.mouse.wheel(
            0,
            Math.min(300, sizes.scroll - sizes.client - 20),
        );
        await expect
            .poll(() => list.evaluate((el) => el.scrollTop))
            .toBeGreaterThan(0);
        await page.waitForTimeout(300);
        expect(await page.evaluate(() => scrollY)).toBe(pageBefore);

        // still open, and the last name can be reached and chosen
        await expect(sheet(page)).toHaveCount(1);
        const last = options(page).last();
        await last.scrollIntoViewIfNeeded();
        await expect(last).toBeInViewport({ ratio: 0.9 });
        await last.click();
        await closed(page);
        expect(await shown(field)).toBe(all.at(-1));
    });

    test('2.3.6 at the end of the list, more scrolling still does not move the page behind', async ({
        page,
    }) => {
        // FAULT: the dropdown's list (.gs-sheet-list, resources/css/cms-glass/03-select.css) has no
        // `overscroll-behavior: contain`, so once it reaches its end the wheel or finger scrolls the page behind,
        // and the open list travels away with its field. Fix: add `overscroll-behavior: contain` to .gs-sheet-list
        // (the date picker's columns already have it, 19-date.css).
        test.fail();
        const { list } = await longList(page);
        const pageBefore = await page.evaluate(() => scrollY);

        for (let i = 0; i < 8; i++) {
            await page.mouse.wheel(0, 500);
            await page.waitForTimeout(100);
        }

        await expect
            .poll(() =>
                list.evaluate(
                    (el) =>
                        el.scrollTop + el.clientHeight >= el.scrollHeight - 2,
                ),
            )
            .toBe(true);
        await page.waitForTimeout(300);
        expect(await page.evaluate(() => scrollY)).toBe(pageBefore);
    });
});

test.describe('in a dialog', () => {
    test.use({ reducedMotion: 'reduce' });

    test('2.3.7 a dropdown in a dialog lies above the dialog, can be read and used, and Escape closes only it', async ({
        page,
    }) => {
        test.setTimeout(120_000);
        await open(page, '/admin/leads');
        await page.getByRole('button', { name: 'Add Lead' }).click();
        const dialog = page.getByRole('dialog');
        await expect(dialog).toBeVisible();
        const fields = dialog.locator('button[aria-haspopup="listbox"]');
        expect(await fields.count()).toBeGreaterThan(0);

        for (let i = 0; i < (await fields.count()); i++) {
            const field = fields.nth(i);
            await field.scrollIntoViewIfNeeded();
            const before = await shown(field);
            await field.click();
            await settled(page);

            // every option that is on screen is the topmost thing at its own place
            for (const o of await options(page).all()) {
                const b = await o.boundingBox();

                if (!b || b.y < 0 || b.y + b.height > 900) {
                    continue;
                }

                const top = await page.evaluate(
                    ([x, y]) =>
                        document
                            .elementFromPoint(x, y)
                            ?.closest('[role=option]')
                            ?.textContent?.trim() ?? null,
                    [b.x + b.width / 2, b.y + b.height / 2],
                );
                expect(top).toBe((await o.textContent())?.trim());
            }

            // readable: the glass is opaque enough and the text is not faded
            const look = await sheet(page).evaluate((el) => ({
                opacity: Number(
                    el.style.opacity || getComputedStyle(el).opacity,
                ),
                text: Number(
                    getComputedStyle(el.querySelector('.gs-opt-text')!).opacity,
                ),
            }));
            expect(look.opacity).toBeGreaterThan(0.95);
            expect(look.text).toBeGreaterThan(0.95);

            // Escape closes the dropdown only; the dialog stays, with nothing changed
            await page.keyboard.press('Escape');
            await closed(page);
            await expect(dialog).toBeVisible();
            expect(await shown(field)).toBe(before);
        }

        // a choice made in the dialog is shown in its field
        const priority = fields.nth(1);
        await priority.click();
        await landed(page);
        const target = options(page).last();
        const label = (await target.textContent())!.trim();
        await target.click();
        await closed(page);
        expect(await shown(priority)).toBe(label);
        await expect(dialog).toBeVisible();
    });
});

test.describe('the registration page', () => {
    test.use({ storageState: { cookies: [], origins: [] } });

    test('2.3.8 the country code list holds every code once, and the chosen one shows in the field', async ({
        page,
    }) => {
        await open(page, '/register');
        const codes = page.getByRole('combobox', { name: 'Country code' });
        await expect(codes).toBeVisible();
        const list = await codes.locator('option').evaluateAll((all) =>
            all.map((o) => ({
                value: (o as HTMLOptionElement).value,
                text: o.textContent?.trim() ?? '',
            })),
        );

        // each is a dialling code, written in its own label, and none twice
        expect(list.length).toBeGreaterThanOrEqual(8);
        expect(new Set(list.map((o) => o.value)).size).toBe(list.length);

        for (const o of list) {
            expect(o.value).toMatch(/^\+\d{1,4}$/);
            expect(o.text).toContain(`(${o.value})`);
        }

        // the countries the clients come from are there
        for (const code of ['+880', '+1', '+44', '+91', '+971']) {
            expect(list.map((o) => o.value)).toContain(code);
        }

        // Bangladesh is first; a choice shows in the field, and is kept with the number
        await expect(codes).toHaveValue('+880');

        for (const o of list) {
            await codes.selectOption(o.value);
            await expect(codes).toHaveValue(o.value);
            expect(
                await codes.evaluate(
                    (s) =>
                        (s as HTMLSelectElement).selectedOptions[0]
                            ?.textContent,
                ),
            ).toBe(o.text);
        }

        await codes.selectOption('+44');
        const phone = page.getByRole('textbox', { name: 'Phone number' });
        await phone.fill('7700 900123');
        // only digits are kept
        await expect(phone).toHaveValue('7700900123');
        await expect(codes).toHaveValue('+44');
    });
});
