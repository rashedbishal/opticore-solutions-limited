// Presses everything that can open something (menus, panels, dialogs, dropdowns, folds) on every page of one area and
// judges what opens. See README.md.
// node e2e/audit/open.mjs <admin|staff|client|public> [path regex]
// Saving, deleting and signing out are impossible here: every request that is not a plain read is stopped.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import process from 'node:process';
import { chromium } from '@playwright/test';
import { measure } from './measure.mjs';
import { SIZES } from './sizes.mjs';

const BASE = process.env.AUDIT_URL ?? 'http://127.0.0.1:8010';
const OUT = process.env.AUDIT_OUT ?? 'test-results/audit';
const [area, filter] = process.argv.slice(2);
const [part, parts] = (process.env.AUDIT_SHARD ?? '1/1').split('/').map(Number);
// The window to press things in, for example AUDIT_WINDOW=375x667.
const [WIDTH, HEIGHT] = (process.env.AUDIT_WINDOW ?? '1440x900')
    .split('x')
    .map(Number);
const SHOTS = Boolean(process.env.AUDIT_SHOTS); // pictures, with the glass on
const EVERY_SIZE = Boolean(process.env.AUDIT_EVERY_SIZE); // measure what opened at all 37 sizes
const TAG = `${WIDTH}${EVERY_SIZE ? 'all' : ''}`;

mkdirSync(`${OUT}/open`, { recursive: true });
const browser = await chromium.launch({
    channel: process.env.AUDIT_CHANNEL, // e.g. chrome, to use the installed one
    args: SHOTS
        ? ['--use-angle=gl', '--ignore-gpu-blocklist']
        : ['--disable-3d-apis'],
});
const context = await browser.newContext({
    viewport: { width: WIDTH, height: HEIGHT },
    reducedMotion: SHOTS ? 'no-preference' : 'reduce',
    storageState: area === 'public' ? undefined : `${OUT}/${area}.session.json`,
});
await context.route('**/*', (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const local = /^(127\.0\.0\.1|localhost|192\.168\.)/.test(url.hostname);
    const reads = ['GET', 'HEAD'].includes(request.method());
    const leaves =
        !url.pathname.startsWith('/build/') &&
        /logout|sign-?out|download|export|backup/.test(url.pathname);

    return local && reads && !leaves ? route.continue() : route.abort();
});

const page = await context.newPage();
const notes = [];
let native = null;
page.on('dialog', (d) => {
    native = `${d.type()}: ${d.message().slice(0, 80)}`;
    void d.dismiss();
});
page.on(
    'pageerror',
    (e) =>
        !/Network error/.test(e.message) && // our own stop on saving
        notes.push(String(e.message).slice(0, 200)),
);

const OPENERS =
    'button:not(:disabled),summary,[role=button],[role=combobox],[role=tab]';

// What can be pressed: one of each kind (a table repeats the same button on every row).
const list = (shell) =>
    page.evaluate(
        ([selector, shellToo]) => {
            const found = new Map();

            for (const el of document.querySelectorAll(selector)) {
                const text = (
                    el.getAttribute('aria-label') ||
                    el.innerText ||
                    el.title ||
                    ''
                )
                    .trim()
                    .replace(/\s+/g, ' ')
                    .replace(/\d+/g, '#')
                    .slice(0, 50);
                const page = el.closest('main,[role=dialog]');
                const icon =
                    el.querySelector('svg')?.getAttribute('class') ?? '';
                const dropdown = el.matches('.gs-select');
                // dropdowns are one component: one on the page and one in each dialog is enough
                const key = dropdown
                    ? `dropdown ${el.closest('[role=dialog]')?.getAttribute('aria-label') ?? ''}`
                    : `${text}|${el.className.toString().replace(/\s+/g, ' ').slice(0, 40)}|${text ? '' : icon}`;

                if (
                    (!page && !shellToo) ||
                    el.matches('[type=submit]') ||
                    /sign ?out|log ?out|^(cancel|close|skip|go back)/i.test(
                        text,
                    ) ||
                    !el.checkVisibility({ visibilityProperty: true }) ||
                    el.getBoundingClientRect().width < 4 ||
                    found.has(key)
                ) {
                    continue;
                }

                found.set(key, text || icon);
                el.setAttribute('data-audit', key);
            }

            return [...found].map(([key, text]) => ({ key, text }));
        },
        [OPENERS, shell],
    );
const locate = (key) => page.locator(`[data-audit=${JSON.stringify(key)}]`);

// Everything that floats above the page right now.
const floating = () =>
    page.evaluate(() => {
        window.__float ??= new WeakMap();
        window.__floatN ??= 0;

        return [...document.body.querySelectorAll('*')]
            .filter((el) => {
                if (el.closest('.cms-wave-bg,.cms-glass-overlay,svg')) {
                    return false;
                }

                const named = el.matches(
                    '[role=dialog],[role=listbox],[role=menu],[aria-modal=true],.gs-sheet',
                );
                const s = getComputedStyle(el);

                if (!named && !['fixed', 'absolute'].includes(s.position)) {
                    return false;
                }

                const r = el.getBoundingClientRect();

                return (
                    r.width > 110 &&
                    r.height > 36 &&
                    s.pointerEvents !== 'none' &&
                    s.visibility !== 'hidden' &&
                    +s.opacity > 0.05
                );
            })
            .map((el) => {
                if (!window.__float.has(el)) {
                    window.__float.set(el, ++window.__floatN);
                }

                el.setAttribute('data-audit-float', window.__float.get(el));

                return window.__float.get(el);
            });
    });

// What is wrong with a thing that has just opened.
const judge = (ids, index) =>
    page.evaluate(
        ([opened, trigger]) => {
            const els = opened
                .map((id) =>
                    document.querySelector(`[data-audit-float="${id}"]`),
                )
                .filter(Boolean);
            const W = window.innerWidth;
            const H = window.innerHeight;
            const full = (r) => r.width > W * 0.95 && r.height > H * 0.95;
            const pane =
                els.find(
                    (el) =>
                        el.matches('[role=dialog],[role=listbox],.gs-sheet') &&
                        !full(el.getBoundingClientRect()),
                ) ??
                els.find((el) => !full(el.getBoundingClientRect())) ??
                els
                    .flatMap((el) => [...el.querySelectorAll('*')])
                    .find((el) => {
                        const r = el.getBoundingClientRect();

                        return (
                            !full(r) &&
                            r.width > 200 &&
                            r.height > 90 &&
                            /rounded|border/.test(el.className.toString())
                        );
                    });

            if (!pane) {
                return null;
            }

            const faults = [];
            const r = pane.getBoundingClientRect();
            const s = getComputedStyle(pane);
            const dialog = pane.matches('[role=dialog]')
                ? pane
                : pane.closest('[role=dialog]');
            const list = pane.matches('.gs-sheet,[role=listbox],[role=menu]');

            if (r.left < -1 || r.right > W + 1) {
                faults.push(
                    `off-screen sideways ${Math.round(r.left)}..${Math.round(r.right)} of ${W}`,
                );
            }

            const scrolls = (el) => {
                for (
                    let p = el;
                    p && p !== document.body;
                    p = p.parentElement
                ) {
                    if (/auto|scroll/.test(getComputedStyle(p).overflowY)) {
                        return true;
                    }
                }

                return false;
            };

            if ((r.top < -1 || r.bottom > H + 1) && !scrolls(pane)) {
                faults.push(
                    `taller than the screen ${Math.round(r.top)}..${Math.round(r.bottom)} of ${H}, cannot scroll`,
                );
            }

            // Glass inside glass: the browser blurs only the outer one, so the page shows through sharp.
            const alpha = (color) =>
                +(color.match(/[\d.]+(?=\)$)/)?.[0] ?? 1) *
                (/rgba|\//.test(color) ? 1 : 1);
            const solid =
                /rgb\(/.test(s.backgroundColor) ||
                alpha(s.backgroundColor) > 0.9;

            if (s.backdropFilter !== 'none') {
                for (
                    let p = pane.parentElement;
                    p && p !== document.documentElement;
                    p = p.parentElement
                ) {
                    const c = getComputedStyle(p);

                    if (
                        c.backdropFilter !== 'none' ||
                        c.filter !== 'none' ||
                        +c.opacity < 1 ||
                        c.maskImage !== 'none' ||
                        c.mixBlendMode !== 'normal'
                    ) {
                        faults.push(
                            `glass inside glass: ${p.tagName.toLowerCase()}.${p.className.toString().slice(0, 50)}`,
                        );
                        break;
                    }
                }
            } else if (
                !solid &&
                !list &&
                !els.some(
                    (el) => getComputedStyle(el).backdropFilter !== 'none',
                )
            ) {
                faults.push(`see-through: ${s.backgroundColor}, no blur`);
            }

            if (!list) {
                if (!dialog) {
                    faults.push('not announced as a dialog');
                } else if (
                    !dialog.getAttribute('aria-label') &&
                    !dialog.getAttribute('aria-labelledby')
                ) {
                    faults.push('dialog without a name');
                }

                if (
                    !(dialog ?? pane).contains(document.activeElement) &&
                    !pane.contains(document.activeElement)
                ) {
                    faults.push('keyboard focus stays behind it');
                }
            }

            // A small panel belongs to its button: near it, and in line with one of its edges or the page's.
            const t = document
                .querySelector(`[data-audit=${JSON.stringify(trigger)}]`)
                ?.getBoundingClientRect();
            const modal = els.some((el) => full(el.getBoundingClientRect()));

            // (a dropdown swells over its own field on purpose)
            if (t && !modal && !list) {
                const gap = Math.max(r.top - t.bottom, t.top - r.bottom);
                const edges = [
                    r.left - t.left,
                    r.right - t.right,
                    (r.left + r.right - t.left - t.right) / 2,
                ];

                if (gap < 2 || gap > 28) {
                    faults.push(`${Math.round(gap)} px from its button`);
                }

                // a header panel stands in line with the page's own edge instead
                const row = document.querySelector('header');
                const edge = row
                    ? row.getBoundingClientRect().right -
                      parseFloat(getComputedStyle(row).paddingRight)
                    : 0;

                if (
                    edges.every((e) => Math.abs(e) > 2) &&
                    Math.abs(r.right - edge) > 2
                ) {
                    faults.push(
                        `not in line with its button (${edges.map(Math.round).join(', ')})`,
                    );
                }
            }

            return {
                what: `${pane.tagName.toLowerCase()}${list ? ' list' : dialog ? ' dialog' : ''} ${Math.round(r.width)}x${Math.round(r.height)}`,
                modal,
                faults,
            };
        },
        [ids, index],
    );

const queue = JSON.parse(readFileSync(`${OUT}/pages.json`, 'utf8'))
    [area].filter((p) => !filter || new RegExp(filter).test(p))
    .filter((_, i) => i % parts === part - 1);
const report = [];
const load = async (path) => {
    await page.goto(BASE + path, { waitUntil: 'load', timeout: 60000 });

    if (SHOTS) {
        await page
            .waitForSelector('html.cms-gl', { timeout: 6000 })
            .catch(() => {});
    }

    await page
        .waitForFunction(() => document.body.innerText.length >= 40, null, {
            timeout: 15000,
        })
        .catch(() => {});
    await page.waitForTimeout(350);

    // signed out: every page after this would be the sign-in page, and look faultless
    if (
        (await page
            .locator(
                'input[type="password"][name="password"], form input[autocomplete="current-password"]',
            )
            .first()
            .isVisible()
            .catch(() => false)) &&
        /login|sign-?in/.test(new URL(page.url()).pathname) &&
        !/login|sign-?in/.test(path)
    ) {
        console.error(
            `SIGNED OUT at ${path}: run "node e2e/audit/crawl.mjs login ${area}" and start again`,
        );
        process.exit(1);
    }

    // a page that did not draw would pass as a page without faults
    if ((await page.evaluate(() => document.body.innerText.length)) < 40) {
        throw new Error('BLANK PAGE');
    }
};
const pause = SHOTS ? 1100 : 380;

const DEPTH = 3; // a button in a dialog behind a tab
const press = async (key) => {
    const button = locate(key).first();

    if (
        !(await button.isVisible().catch(() => false)) ||
        (await button.isDisabled().catch(() => true))
    ) {
        return 'gone';
    }

    return button
        .click({ timeout: 2500 })
        .then(() => 'pressed')
        .catch(() => 'covered');
};

for (const [turn, path] of queue.entries()) {
    const shell = part === 1 && turn === 0;
    const seen = new Set();
    let at = null; // the presses that led to what is on the screen now; null: unknown, load the page again
    const go = async (trail) => {
        if (at !== null && at === trail.join('>')) {
            return true;
        }

        await load(path);
        await list(shell);

        for (const key of trail) {
            if ((await press(key)) !== 'pressed') {
                return false;
            }

            await page.waitForTimeout(pause);
            await list(shell);
        }

        at = trail.join('>');

        return true;
    };
    const work = [];
    const more = async (trail) => {
        for (const opener of await list(shell)) {
            if (!seen.has(opener.key)) {
                seen.add(opener.key);
                work.push({ ...opener, trail });
            }
        }
    };

    try {
        await go([]);
        await more([]);

        while (work.length) {
            // finish what the screen shows before loading the page again
            const next = work.findIndex((w) => w.trail.join('>') === at);
            const [opener] = work.splice(Math.max(next, 0), 1);

            if (!(await go(opener.trail))) {
                at = null;
                continue;
            }

            const before = new Set(await floating());
            const faultsBefore = new Set(
                (await page.evaluate(measure)).map(
                    (f) => `${f.kind} | ${f.el}`,
                ),
            );
            const url = page.url();
            native = null;
            notes.length = 0;
            const result = await press(opener.key);

            if (result === 'gone') {
                continue;
            }

            const name = [...opener.trail, opener.key]
                .map((k) => k.split('|')[0])
                .join(' > ');

            if (result === 'covered') {
                report.push({
                    path,
                    opener: name,
                    faults: ['cannot be pressed: something covers it'],
                });
                at = null;
                continue;
            }

            await page.waitForTimeout(pause);

            if (page.url() !== url) {
                at = null;
                continue;
            }

            const opened = (await floating()).filter((id) => !before.has(id));
            const verdict = opened.length
                ? await judge(opened, opener.key)
                : null;
            const entry = {
                path,
                opener: name,
                what: verdict?.what,
                faults: verdict?.faults ?? [],
            };

            if (native) {
                entry.faults.push(`the browser's own box: ${native}`);
            }

            entry.faults.push(...new Set(notes.map((n) => `ERROR ${n}`)));
            const trail = [...opener.trail, opener.key];

            // a tab or a fold: it opened nothing, but there may be new things to press
            at = trail.join('>');

            if (trail.length < DEPTH) {
                await more(trail);
            }

            if (!verdict) {
                // the rest of this level can still be pressed from here when its buttons are still on the page
                at = work.some((w) => w.trail.join('>') === at)
                    ? at
                    : opener.trail.join('>');

                if (entry.faults.length) {
                    report.push(entry);
                }

                continue;
            }

            if (SHOTS) {
                entry.shot = `${area}${path}_${name}_${WIDTH}`
                    .replace(/\W+/g, '_')
                    .slice(0, 130);
                await page.screenshot({
                    path: `${OUT}/open/${entry.shot}.png`,
                });
            }

            const sizes = EVERY_SIZE
                ? SIZES
                : [[`${WIDTH}x${HEIGHT}`, WIDTH, HEIGHT]];

            for (const [size, width, height] of sizes) {
                if (EVERY_SIZE) {
                    await page.setViewportSize({ width, height });
                    await page.waitForTimeout(120);
                }

                for (const f of await page.evaluate(measure)) {
                    const key = `${f.kind} | ${f.el}`;

                    if (!faultsBefore.has(key)) {
                        entry.sizes ??= {};
                        (entry.sizes[key] ??= []).push(`${size} (${f.detail})`);
                    }
                }

                if (EVERY_SIZE) {
                    const now = await judge(opened, opener.key);

                    for (const f of now?.faults ?? []) {
                        if (/off-screen|taller/.test(f)) {
                            entry.sizes ??= {};
                            (entry.sizes[f.split(' ')[0]] ??= []).push(
                                `${size} (${f})`,
                            );
                        }
                    }
                }
            }

            if (EVERY_SIZE) {
                await page.setViewportSize({ width: WIDTH, height: HEIGHT });
            }

            await page.keyboard.press('Escape');
            let left = opened;

            for (let n = 0; n < 8 && left.length; n++) {
                await page.waitForTimeout(250);
                left = (await floating()).filter((id) => opened.includes(id));
            }

            if (left.length) {
                entry.faults.push('Escape does not close it');
                at = null;
            } else {
                at = opener.trail.join('>');

                if (
                    !(await locate(opener.key)
                        .first()
                        .evaluate((el) => el === document.activeElement)
                        .catch(() => true))
                ) {
                    entry.faults.push('focus is lost after closing');
                }
            }

            report.push(entry);
        }
    } catch (e) {
        report.push({ path, faults: [`FAILED ${String(e).slice(0, 200)}`] });
    }

    writeFileSync(
        `${OUT}/open/${area}.${TAG}.${part}.json`,
        JSON.stringify(report, null, 1),
    );
    console.log(`${turn + 1}/${queue.length} ${path}`);
}

await browser.close();
