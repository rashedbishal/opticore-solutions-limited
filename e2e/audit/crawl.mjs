// Opens every page of one area and measures it at every size. See README.md.
// node e2e/audit/crawl.mjs <login|measure|shots> <admin|staff|client|public> [path regex]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import process from 'node:process';
import { chromium } from '@playwright/test';
import { measure, semantics } from './measure.mjs';
import { SIZES } from './sizes.mjs';

const BASE = process.env.AUDIT_URL ?? 'http://127.0.0.1:8010';
const OUT = process.env.AUDIT_OUT ?? 'test-results/audit';
const PASSWORD = process.env.AUDIT_PASSWORD;
const SHOTS = (process.env.AUDIT_SHOTS ?? '320,768,1440,3840')
    .split(',')
    .map(Number);
// AUDIT_SIZES=phone-320,4k-3840 limits the sizes; AUDIT_TAG names the result file.
const ONLY = process.env.AUDIT_SIZES?.split(',');
const TAG = process.env.AUDIT_TAG ?? '';
const [mode, area, filter] = process.argv.slice(2);

const LOGIN = {
    client: ['/login', 'audit-client@example.test'],
    staff: ['/staff/login', 'audit-staff@example.test'],
    admin: ['/admin/login', 'audit-admin@example.test'],
};
const PAGES = JSON.parse(readFileSync(`${OUT}/pages.json`, 'utf8'));

// Nothing leaves this machine: no analytics hits, no payment or social scripts.
const stayLocal = async (context) => {
    await context.route(
        (url) =>
            !/^(127\.0\.0\.1|localhost|192\.168\.)/.test(url.hostname) ||
            url.pathname.startsWith('/_boost'),
        (route) => route.abort(),
    );
    // Vite sometimes points the site's own fonts at its own address, where they do not exist.
    await context.route(/\/fonts\/sf-pro\//, (route) =>
        route.fulfill({
            path: `public${new URL(route.request().url()).pathname}`,
            headers: {
                'access-control-allow-origin': '*',
                'content-type': 'font/woff2',
            },
        }),
    );
};

async function signIn(context, [url, email]) {
    const page = await context.newPage();
    await page.goto(BASE + url);
    // The public pages also carry a newsletter form, so stay in the form with the password.
    const form = page.locator('form', {
        has: page.locator('input[type=password]'),
    });
    await form.locator('input').first().fill(email);
    await form.locator('input[type=password]').fill(PASSWORD);
    await form.locator('button[type=submit]').click();

    if (url === '/admin/login') {
        await page.getByRole('button', { name: 'Proceed' }).click();
    }

    await page.waitForURL((u) => !u.pathname.includes('login'));
    await page.close();
}

const browser = await chromium.launch({
    channel: process.env.AUDIT_CHANNEL, // e.g. chrome, to use the installed one
    args: process.env.AUDIT_GPU
        ? ['--use-angle=gl', '--ignore-gpu-blocklist']
        : ['--disable-3d-apis'],
});
mkdirSync(`${OUT}/shots`, { recursive: true });

const state = `${OUT}/${area}.session.json`;

if (mode === 'login') {
    const context = await browser.newContext();
    await stayLocal(context);
    await signIn(context, LOGIN[area]);
    await context.storageState({ path: state });
    await browser.close();
    process.exit();
}

const context = await browser.newContext({
    reducedMotion: 'reduce',
    storageState: LOGIN[area] ? state : undefined,
});
await stayLocal(context);
const [part, parts] = (process.env.AUDIT_SHARD ?? '1/1').split('/').map(Number);
const queue = PAGES[area]
    .filter((p) => !filter || new RegExp(filter).test(p))
    .filter((_, i) => i % parts === part - 1);
const report = [];
// Wait until the layout has stopped moving: the sidebar slides when the window crosses its breakpoint, and
// measuring during the slide reports faults that are not there.
const settle = (page) =>
    page.evaluate(async () => {
        const read = () => {
            // looked up each time: a page may still be swapping its content
            const main = document.querySelector('main') ?? document.body;
            const r = main?.getBoundingClientRect() ?? {};

            return `${r.x},${r.width},${r.height}`;
        };
        let last = '';
        let still = 0;

        for (let i = 0; i < 25 && still < 2; i++) {
            await new Promise((r) =>
                requestAnimationFrame(() => setTimeout(r, 50)),
            );
            const now = read();
            still = now === last ? still + 1 : 0;
            last = now;
        }
    });

async function visit(page, path) {
    const errors = [];
    const onError = (e) => errors.push(String(e.message ?? e).slice(0, 300));
    const onConsole = (m) =>
        m.type() === 'error' &&
        !/ERR_FAILED|Failed to send logs/.test(m.text()) &&
        errors.push(m.text().slice(0, 300));
    page.on('pageerror', onError);
    page.on('console', onConsole);
    await page.setViewportSize({ width: 1440, height: 900 });
    const response = await page.goto(BASE + path, {
        waitUntil: 'load',
        timeout: 60000,
    });
    await page
        .waitForFunction(
            () => document.body.innerText.trim().length > 20,
            null,
            { timeout: 15000 },
        )
        .catch(() => errors.push('BLANK PAGE'));
    await page.waitForTimeout(500);
    const entry = {
        path,
        landed: new URL(page.url()).pathname,
        status: response?.status(),
        faults: {},
    };

    for (const [size, width, height] of SIZES) {
        if (
            ONLY
                ? !ONLY.includes(size)
                : mode === 'shots' && !SHOTS.includes(width)
        ) {
            continue;
        }

        await page.setViewportSize({ width, height });
        await settle(page);

        if (mode === 'shots') {
            const file = `${OUT}/shots/${area}${path.replace(/[/:]+/g, '_')}@${width}.jpg`;
            await page.screenshot({ path: file, type: 'jpeg', quality: 70 });
            continue;
        }

        for (const f of await page.evaluate(measure)) {
            (entry.faults[`${f.kind} | ${f.el}`] ??= []).push(
                `${size} (${f.detail})`,
            );
        }
    }

    entry.semantics = await page.evaluate(semantics);
    entry.errors = [...new Set(errors)];
    page.off('pageerror', onError);
    page.off('console', onConsole);
    report.push(entry);
}

const page = await context.newPage();

for (const path of queue) {
    try {
        await visit(page, path);
    } catch (e) {
        report.push({ path, failed: String(e).slice(0, 300) });
    }

    // saved after every page, so a long run can be read and stopped
    if (mode === 'measure') {
        writeFileSync(
            `${OUT}/${area}.${TAG}${part}.json`,
            JSON.stringify(report, null, 1),
        );
    }
}

console.log(
    `${mode} ${area} ${part}/${parts}: ${report.length} pages, ${report.filter((r) => r.failed).length} failed`,
);
await browser.close();
