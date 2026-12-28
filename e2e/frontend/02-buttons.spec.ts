import type { Area } from './helpers';
import type { Locator, Page } from '@playwright/test';
import { as, expect, open, test } from './helpers';

/*
 * Chapter 2.1, buttons and links (docs/frontend-redesign/testing/automated/02-components-and-interactions.md).
 * The FAQ list is the playground for saving: every FAQ made here starts with PREFIX, is hidden from the public page,
 * and is deleted again by the test that made it (and by the sweep after each test, should a test stop half-way).
 */

const PREFIX = 'e2e-ch2-buttons';

/** The main (blue) tint of resources/css/cms-glass/15-tint.css: what makes a control the main action. */
const BLUE = '0 50 198';

/** Pages with icon-only buttons, by who opens them. */
const ICON_PAGES: Record<Area, string[]> = {
    admin: [
        '/admin',
        '/admin/tasks',
        '/admin/tasks/create',
        '/admin/invoices',
        '/admin/faqs',
        '/admin/leads',
        '/admin/clients',
        '/admin/orders',
        '/admin/blogs',
        '/admin/employees',
        '/admin/payroll',
    ],
    staff: ['/staff', '/staff/leave', '/staff/tasks'],
    client: ['/dashboard', '/invoices', '/profile'],
};

/** Pages whose date fields use GlassDate, whose "Choose a date" button has no tooltip (see the report). */
const UNTITLED: Record<string, string> = {
    '/admin/tasks/create':
        'GlassDate\'s "Choose a date" button and the "Back to tasks" arrow have aria-label but no title',
    '/admin/leads': 'GlassDate\'s "Choose a date" button has no title',
    '/admin/orders': 'GlassDate\'s "Choose a date" button has no title',
    '/admin/payroll':
        'GlassDate\'s "Choose a date" / "Choose a month" buttons have no title',
    '/staff/leave': 'GlassDate\'s "Choose a date" button has no title',
    '/staff/tasks': 'GlassDate\'s "Choose a date" button has no title',
    '/dashboard':
        'the "Notifications" button on the client home has aria-label but no title',
    '/profile':
        'the order list\'s "Previous" / "Next" page buttons have no title',
};

/** The frame of each area, and what in it has no tooltip (see the report). */
const SHELLS: [Area, string, string][] = [
    [
        'admin',
        '/admin/tasks',
        'CMS header: "Toggle sidebar" (sr-only text) and "Notifications" have no title',
    ],
    [
        'staff',
        '/staff',
        'portal header: "Hide menu" and the "Alerts" bell have no title',
    ],
    [
        'client',
        '/dashboard',
        'portal header: "Hide menu", "Switch to dark mode" and "Notifications" have no title',
    ],
];

/** Ten views for counting the main buttons. */
const VIEW_PAGES: [Area, string][] = [
    ['admin', '/admin/tasks'],
    ['admin', '/admin/invoices'],
    ['admin', '/admin/faqs/create'],
    ['admin', '/admin/employees/create'],
    ['admin', '/admin/projects'],
    ['admin', '/admin/payroll'],
    ['admin', '/admin/leads'],
    ['admin', '/admin/clients'],
    ['staff', '/staff/profile'],
    ['staff', '/staff/leave'],
    ['client', '/dashboard'],
    ['client', '/profile'],
];

/** One blue check per row: every row of the list is a main action (see the report). */
const MANY_BLUE: Record<string, string> = {
    '/admin/projects':
        'the Statuses card gives each status row its own blue Save (SaveAction)',
    '/admin/payroll':
        'the Salaries card gives each employee row its own blue Save (SaveAction)',
};

/** The create forms whose last row is compared. */
const FORMS = [
    '/admin/blogs/create',
    '/admin/categories/create',
    '/admin/employees/create',
    '/admin/faqs/create',
    '/admin/job-listings/create',
    '/admin/portfolios/create',
    '/admin/services/create',
    '/admin/sub-categories/create',
    '/admin/tasks/create',
    '/admin/testimonials/create',
    '/admin/users/create',
];

/** Visible, not hidden from screen readers, not in a closed menu. */
async function iconOnly(page: Page, where: 'page' | 'shell' = 'page') {
    return page.evaluate((where) => {
        const shown = (el: Element) => {
            const box = el.getBoundingClientRect();
            const style = getComputedStyle(el);

            return (
                box.width > 1 &&
                box.height > 1 &&
                style.visibility !== 'hidden' &&
                !el.closest('[aria-hidden="true"], [inert], .sr-only')
            );
        };
        const text = (el: Element | null) =>
            (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
        // the accessible name, as far as these buttons need it (aria-labelledby, aria-label, sr-only text, alt, title)
        const nameOf = (el: Element) => {
            const by = el.getAttribute('aria-labelledby');

            if (by) {
                return by
                    .split(/\s+/)
                    .map((id) => text(document.getElementById(id)))
                    .join(' ')
                    .trim();
            }

            return (
                el.getAttribute('aria-label')?.trim() ||
                text(el.querySelector('.sr-only')) ||
                el.querySelector('img[alt]')?.getAttribute('alt')?.trim() ||
                text(el.querySelector('svg title')) ||
                el.getAttribute('title')?.trim() ||
                text(el)
            );
        };

        // the text a person sees: everything but screen-reader-only text
        const seen = (el: Element) => {
            const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
            let out = '';

            while (walker.nextNode()) {
                if (!walker.currentNode.parentElement?.closest('.sr-only')) {
                    out += walker.currentNode.textContent;
                }
            }

            return out.trim();
        };

        return (
            [...document.querySelectorAll('button, a[href], [role="button"]')]
                .filter(shown)
                // the page's own part, or the frame around it (header, sidebar, menus)
                .filter((el) => (where === 'page') === !!el.closest('main'))
                // dropdowns are chapter 2.3; a logo picture is a picture, not an icon
                .filter((el) => !el.matches('[aria-haspopup="listbox"]'))
                .filter((el) => !el.querySelector('img'))
                .filter((el) => !seen(el))
                .map((el) => ({
                    what: `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ''}.${String(el.className).split(' ').slice(0, 3).join('.')}`,
                    title: el.getAttribute('title')?.trim() ?? '',
                    name: nameOf(el),
                }))
        );
    }, where);
}

/** Removes the FAQs this file made, page by page from the start of the list. */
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

/** A signature of how a control looks: what changes between its states. */
async function looks(button: Locator) {
    return button.evaluate((el) => {
        const s = getComputedStyle(el);
        const after = getComputedStyle(el, '::after');

        return JSON.stringify([
            s.backgroundImage,
            s.backgroundColor,
            s.boxShadow,
            s.transform,
            s.scale,
            s.outlineStyle,
            s.outlineColor,
            s.opacity,
            s.cursor,
            s.filter,
            after.opacity,
            el.querySelector('svg')?.getAttribute('class') ?? '',
        ]);
    });
}

test.describe('as the mother admin', () => {
    test.use(as('admin'));

    test.afterEach(async ({ page }, info) => {
        if (info.title.startsWith('2.1.4') || info.title.startsWith('2.1.1')) {
            await sweepFaqs(page);
        }
    });

    test('2.1.1 a button has six states that can be told apart', async ({
        page,
    }) => {
        // Proxy for "can be told apart": the computed look (fill, shadow, size, outline, opacity, cursor, the light
        // layer on top and the icon) differs between every two of the six states. Plain glass, as in the other files.
        await open(page, '/admin/faqs/create');
        const save = page.getByRole('button', { name: 'Save FAQ' });
        const cancel = page.getByRole('link', { name: 'Cancel' });
        await expect(save).toBeVisible();
        await page.mouse.move(0, 0);
        const states: Record<string, string> = {};

        states.rest = await looks(save);

        await save.hover();
        await expect.poll(() => looks(save)).not.toBe(states.rest);
        states.pointed = await looks(save);

        await page.mouse.down();
        await expect.poll(() => looks(save)).not.toBe(states.pointed);
        states.pressed = await looks(save);
        // let go away from the button, so nothing is sent
        await page.mouse.move(0, 0);
        await page.mouse.up();

        await cancel.focus();
        await page.keyboard.press('Tab');
        await expect(save).toBeFocused();
        expect(await save.evaluate((el) => el.matches(':focus-visible'))).toBe(
            true,
        );
        states.focused = await looks(save);
        await save.blur();

        // busy: an empty form is sent (the server refuses it, nothing is saved) and the answer is held back a moment
        let release = () => {};
        const held = new Promise<void>((done) => (release = done));
        await page.route('**/admin/faqs', async (route) => {
            if (route.request().method() === 'POST') {
                await held;
            }

            await route.continue();
        });
        await page.mouse.move(0, 0);
        await save.click();
        await expect(save).toBeDisabled();
        await expect(save.locator('svg.animate-spin')).toBeVisible();
        await page.mouse.move(0, 0);
        states.busy = await looks(save);
        release();
        await expect(page.getByRole('dialog')).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(save).toBeEnabled();

        await save.evaluate((el) => el.setAttribute('disabled', ''));
        states.off = await looks(save);

        const names = Object.keys(states);

        for (const a of names) {
            for (const b of names) {
                if (a < b) {
                    expect(
                        states[a],
                        `"${a}" and "${b}" look the same`,
                    ).not.toBe(states[b]);
                }
            }
        }
    });

    test('2.1.4 a save button pressed twice, fast, saves once', async ({
        page,
    }) => {
        const question = `${PREFIX} twice ${Date.now()}`;
        let posts = 0;
        page.on('request', (r) => {
            if (r.method() === 'POST' && /\/admin\/faqs$/.test(r.url())) {
                posts++;
            }
        });

        await open(page, '/admin/faqs/create');
        await page.getByRole('textbox', { name: 'Question' }).fill(question);
        await page.getByRole('textbox', { name: 'Answer' }).fill('Saved once.');
        await page.getByLabel('Active (visible on FAQ page)').uncheck();
        await page.getByRole('button', { name: 'Save FAQ' }).dblclick();

        await expect(page).toHaveURL(/\/admin\/faqs$/);
        await expect(
            page.locator('main tbody tr', { hasText: question }),
        ).toHaveCount(1);
        expect(posts).toBe(1);

        // the same with three presses from the keyboard
        const again = `${PREFIX} enter ${Date.now()}`;
        posts = 0;
        await open(page, '/admin/faqs/create');
        await page.getByRole('textbox', { name: 'Question' }).fill(again);
        await page.getByRole('textbox', { name: 'Answer' }).fill('Once.');
        await page.getByLabel('Active (visible on FAQ page)').uncheck();
        await page.getByRole('button', { name: 'Save FAQ' }).focus();
        await page.keyboard.press('Enter');
        await page.keyboard.press('Enter');
        await page.keyboard.press('Enter');
        await expect(page).toHaveURL(/\/admin\/faqs$/);
        await expect(
            page.locator('main tbody tr', { hasText: again }),
        ).toHaveCount(1);
        expect(posts).toBe(1);
    });

    test('2.1.5 a switched-off button does nothing and looks switched off (real styles)', async ({
        page,
    }) => {
        // The component side is in resources/js/__tests__/Components/Ch2Buttons.test.tsx; this checks the theme's
        // styles in the browser.
        await open(page, '/admin/faqs/create');
        const save = page.getByRole('button', { name: 'Save FAQ' });
        await save.evaluate((el) => el.setAttribute('disabled', ''));
        let posts = 0;
        page.on(
            'request',
            (r) =>
                r.method() === 'POST' &&
                /\/admin\/faqs$/.test(r.url()) &&
                posts++,
        );

        await save.click({ force: true });
        await page.waitForTimeout(500);
        expect(posts).toBe(0);
        await expect(page).toHaveURL(/\/admin\/faqs\/create$/);

        const style = await save.evaluate((el) => {
            const s = getComputedStyle(el);

            return { opacity: Number(s.opacity), cursor: s.cursor };
        });
        expect(style.opacity).toBeLessThanOrEqual(0.6);
        expect(style.cursor).toBe('not-allowed');

        // a row's Delete that cannot be used: the tasks list has none switched off, so take one and switch it off
        await open(page, '/admin/tasks');
        const del = page
            .locator('main tbody tr')
            .first()
            .getByRole('button', { name: 'Delete' });
        await del.evaluate((el) => el.setAttribute('disabled', ''));
        await del.click({ force: true });
        await expect(page.getByRole('dialog')).toHaveCount(0);
        expect(
            await del.evaluate((el) => Number(getComputedStyle(el).opacity)),
        ).toBeLessThanOrEqual(0.6);
    });

    for (const path of FORMS) {
        test(`2.1.7 the last row of ${path}: Cancel first, Save last, at the right`, async ({
            page,
        }) => {
            test.fail(
                path === '/admin/employees/create',
                'Fault: Save ("Add employee") comes first and Back second, at the left (Employee/Form.tsx)',
            );
            await open(page, path);
            const row = await page.evaluate(() => {
                const forms = [...document.querySelectorAll('main form')];
                const form = forms.at(-1)!;
                const submits = [
                    ...form.querySelectorAll(
                        'button[type="submit"], button:not([type])',
                    ),
                ];
                const save = submits.at(-1)!;
                const bar = save.parentElement!;
                const name = (el: Element) =>
                    (
                        el.getAttribute('aria-label') ||
                        (el as HTMLElement).innerText
                    ).trim();
                const items = [
                    ...bar.querySelectorAll(
                        ':scope > a, :scope > button, :scope > * > a, :scope > * > button',
                    ),
                ]
                    .filter((el) => el.getBoundingClientRect().width > 1)
                    .map((el) => ({
                        name: name(el),
                        save: el === save,
                        left: el.getBoundingClientRect().left,
                        right: el.getBoundingClientRect().right,
                    }));
                const box = form.getBoundingClientRect();
                const pad = parseFloat(getComputedStyle(form).paddingRight);

                return { items, right: box.right - pad };
            });
            const names = row.items.map((i) => i.name);
            const save = row.items.find((i) => i.save)!;
            const cancel = row.items.find((i) => /cancel|back/i.test(i.name));

            expect(cancel, `no Cancel in ${names.join(', ')}`).toBeTruthy();
            expect(cancel!.right, names.join(', ')).toBeLessThanOrEqual(
                save.left,
            );
            expect(
                Math.max(...row.items.map((i) => i.right)),
                'Save is not the last',
            ).toBe(save.right);
            expect(
                save.right,
                'Save is not at the right edge of the form',
            ).toBeGreaterThanOrEqual(row.right - 4);
        });
    }

    test('2.1.7 the FAQ dialog: Cancel first, Save last, at the right', async ({
        page,
    }) => {
        await open(page, '/admin/faqs');
        await page.getByRole('button', { name: 'Add FAQ' }).click();
        const dialog = page.getByRole('dialog');
        const cancel = (await dialog
            .getByRole('button', { name: 'Cancel' })
            .boundingBox())!;
        const save = (await dialog
            .getByRole('button', { name: 'Save FAQ' })
            .boundingBox())!;
        const form = (await dialog.locator('form').boundingBox())!;
        expect(cancel.x + cancel.width).toBeLessThanOrEqual(save.x);
        expect(save.x + save.width).toBeGreaterThanOrEqual(
            form.x + form.width - 4,
        );
    });
});

for (const area of Object.keys(ICON_PAGES) as Area[]) {
    test.describe(`icon-only buttons, ${area}`, () => {
        test.use(as(area));

        for (const path of ICON_PAGES[area]) {
            test(`2.1.2 every icon-only button on ${path} shows its name when pointed at`, async ({
                page,
            }) => {
                test.fail(path in UNTITLED, `Fault: ${UNTITLED[path]}`);
                await open(page, path);
                await page.waitForLoadState('networkidle');
                const buttons = await iconOnly(page);
                const missing = buttons.filter((b) => b.title.length < 2);
                expect(
                    missing.map((b) => `${b.what} (${b.name || 'no name'})`),
                ).toEqual([]);

                // the tooltip says the same as the screen reader name
                const differ = buttons.filter(
                    (b) => b.name && b.title && b.title !== b.name,
                );
                test.info().annotations.push({
                    type: 'tooltip differs from name',
                    description:
                        differ
                            .map((b) => `${b.title} / ${b.name}`)
                            .join('; ') || 'none',
                });

                // the native tooltip is drawn by the browser after a moment: pointing at one must not hide its title
                const first = page
                    .locator('main [title]:is(button, a, [role="button"])')
                    .first();

                if (await first.count()) {
                    await first.hover();
                    await expect(first).toHaveAttribute('title', /\S{2,}/);
                }
            });

            test(`2.1.3 every icon-only button on ${path} has a clear name`, async ({
                page,
            }) => {
                await open(page, path);
                await page.waitForLoadState('networkidle');
                const buttons = await iconOnly(page);
                const GENERIC =
                    /^(button|link|icon|click|click here|here|more|submit|img|image|svg|untitled|[a-z]|\W*)$/i;
                const unclear = buttons.filter(
                    (b) => b.name.length < 2 || GENERIC.test(b.name),
                );
                expect(unclear.map((b) => `${b.what} "${b.name}"`)).toEqual([]);

                // the same bare name many times ("Edit", "Delete" in every row) is allowed by the table's context,
                // but noted: "Edit invoice INV-1" would be clearer when read out of context
                const count = new Map<string, number>();
                buttons.forEach((b) =>
                    count.set(b.name, (count.get(b.name) ?? 0) + 1),
                );
                test.info().annotations.push({
                    type: 'repeated names',
                    description:
                        [...count]
                            .filter(([, n]) => n > 1)
                            .map(([name, n]) => `${name} x${n}`)
                            .join(', ') || 'none',
                });
            });
        }
    });
}

for (const [area, path] of VIEW_PAGES) {
    test.describe(`main buttons, ${area} ${path}`, () => {
        test.use(as(area));

        test(`2.1.6 at most one main (blue) button in each view of ${path}`, async ({
            page,
        }) => {
            test.fail(path in MANY_BLUE, `Fault: ${MANY_BLUE[path]}`);
            await open(page, path);
            await page.waitForLoadState('networkidle');
            // A view is the screen at one scroll position; the page is walked in half-screen steps. A chosen tab
            // (role tab, aria-selected/pressed/current) is a marked place, not an action, and is not counted.
            const worst = await page.evaluate(async (blue) => {
                const height = innerHeight;
                const total = document.documentElement.scrollHeight;
                let most: string[] = [];

                for (let y = 0; y < total; y += height / 2) {
                    window.scrollTo(0, y);
                    await new Promise((r) => setTimeout(r, 50));
                    const here = [
                        ...document.querySelectorAll(
                            'button, a[href], [role="button"]',
                        ),
                    ]
                        .filter((el) => {
                            const box = el.getBoundingClientRect();
                            const style = getComputedStyle(el);

                            return (
                                box.width > 1 &&
                                box.bottom > 0 &&
                                box.top < height &&
                                style.visibility !== 'hidden' &&
                                !el.closest(
                                    '.cms-sidebar, [aria-hidden="true"]',
                                ) &&
                                !el.matches(
                                    '[role="tab"], [aria-selected="true"], [aria-pressed="true"], [aria-current]',
                                ) &&
                                style.getPropertyValue('--gl-tint').trim() ===
                                    blue
                            );
                        })
                        .map(
                            (el) =>
                                (el as HTMLElement).innerText.trim() ||
                                el.getAttribute('aria-label') ||
                                '?',
                        );

                    if (here.length > most.length) {
                        most = here;
                    }
                }

                return most;
            }, BLUE);

            expect(worst.length, worst.join(', ')).toBeLessThanOrEqual(1);
        });
    });
}

test.describe('main buttons in a dialog', () => {
    test.use(as('admin'));

    test('2.1.6 at most one main (blue) button in the FAQ dialog', async ({
        page,
    }) => {
        await open(page, '/admin/faqs');
        await page.getByRole('button', { name: 'Add FAQ' }).click();
        const dialog = page.getByRole('dialog');
        await expect(dialog).toBeVisible();
        const blue = await dialog
            .locator('button, a[href]')
            .evaluateAll(
                (all, tint) =>
                    all.filter(
                        (el) =>
                            getComputedStyle(el)
                                .getPropertyValue('--gl-tint')
                                .trim() === tint,
                    ).length,
                BLUE,
            );
        expect(blue).toBe(1);
    });
});

for (const [area, path, fault] of SHELLS) {
    test.describe(`the frame, ${area}`, () => {
        test.use(as(area));

        test(`2.1.2 every icon-only button of the ${area} frame shows its name when pointed at`, async ({
            page,
        }) => {
            test.fail(true, `Fault: ${fault}`);
            await open(page, path);
            await page.waitForLoadState('networkidle');
            const missing = (await iconOnly(page, 'shell')).filter(
                (b) => b.title.length < 2,
            );
            expect(missing.map((b) => `${b.what} (${b.name})`)).toEqual([]);
        });

        test(`2.1.3 every icon-only button of the ${area} frame has a clear name`, async ({
            page,
        }) => {
            await open(page, path);
            await page.waitForLoadState('networkidle');
            const buttons = await iconOnly(page, 'shell');
            expect(buttons.length).toBeGreaterThan(0);
            const unclear = buttons.filter(
                (b) =>
                    b.name.length < 2 ||
                    /^(button|link|icon|click|here|more|submit|img|image|svg|[a-z]|\W*)$/i.test(
                        b.name,
                    ),
            );
            expect(unclear.map((b) => `${b.what} "${b.name}"`)).toEqual([]);
        });
    });
}
