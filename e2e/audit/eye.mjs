// Screenshots for checking pages by eye, with the glass effects on, against the local app (port 8000).
//   node e2e/audit/eye.mjs signin
//   node e2e/audit/eye.mjs shots <folder> admin:/admin/invoices@1440x900 'client:/dashboard@375x812*' ...
// Areas: admin, staff, client, none. A star takes the whole page. Sessions go to $EYE_SESSIONS.
import { mkdirSync, readFileSync } from 'node:fs';
import process from 'node:process';
import { chromium } from '@playwright/test';

const BASE = process.env.EYE_BASE ?? 'http://127.0.0.1:8000';
const SESSIONS = process.env.EYE_SESSIONS ?? 'test-results/eye-sessions';
const [mode, out, ...jobs] = process.argv.slice(2);
const local = (url) =>
    /^(127\.0\.0\.1|localhost|192\.168\.)/.test(url.hostname);
const font = (url) => /^fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);

if (!local(new URL(BASE))) {
    throw new Error('Only for the local app.');
}

const browser = await chromium.launch({
    args: ['--use-angle=gl', '--ignore-gpu-blocklist'],
});

async function signIn() {
    const password = readFileSync('.env', 'utf8').match(
        /^AUDIT_PASSWORD=(.*)$/m,
    )[1];
    mkdirSync(SESSIONS, { recursive: true });

    for (const [area, path] of [
        ['admin', '/admin/login'],
        ['staff', '/staff/login'],
        ['client', '/login'],
    ]) {
        const context = await browser.newContext();
        const page = await context.newPage();
        await page.goto(BASE + path);
        await page.waitForTimeout(3000);
        await page.fill(
            'input[name=email], input[type=email]',
            `audit-${area}@example.test`,
        );
        await page.fill('input[type=password]', password);
        await page.keyboard.press('Enter');

        if (area === 'admin') {
            await page.getByRole('button', { name: 'Proceed' }).click();
        }

        await page.waitForTimeout(4000);
        console.log(area, new URL(page.url()).pathname);
        await context.storageState({ path: `${SESSIONS}/${area}.json` });
        await context.close();
    }
}

async function shot(job) {
    const [, area, path, , w = 1440, h = 900, full] = job.match(
        /^(\w+):([^@*]+)(@(\d+)x(\d+))?(\*)?$/,
    );
    const context = await browser.newContext({
        viewport: { width: +w, height: +h },
        storageState: area === 'none' ? undefined : `${SESSIONS}/${area}.json`,
    });
    await context.route(
        (url) => !local(url) && !font(url),
        (route) => route.abort(),
    );
    const page = await context.newPage();
    const errors = new Set();
    page.on('pageerror', (e) => errors.add(e.message.slice(0, 160)));

    try {
        const response = await page.goto(BASE + path, { timeout: 40000 });
        await page.waitForTimeout(2200);

        if (full) {
            const height = await page.evaluate(() =>
                Math.max(
                    ...[
                        document.scrollingElement,
                        ...document.querySelectorAll('main'),
                    ].map((e) => e.scrollHeight),
                ),
            );
            await page.setViewportSize({
                width: +w,
                height: Math.min(height + 80, 5000),
            });
            await page.waitForTimeout(900);
        }

        const file = `${area}${path.replace(/\W+/g, '_')}_${w}.png`;
        await page.screenshot({ path: `${out}/${file}` });
        console.log(
            response.status(),
            new URL(page.url()).pathname,
            file,
            [...errors].join(' | '),
        );
    } catch (e) {
        console.log('FAIL', job, e.message.slice(0, 150));
    }

    await context.close();
}

if (mode === 'signin') {
    await signIn();
} else {
    mkdirSync(out, { recursive: true });
    await Promise.all(
        [1, 2, 3].map(async () => {
            while (jobs.length) {
                await shot(jobs.shift());
            }
        }),
    );
}

await browser.close();
