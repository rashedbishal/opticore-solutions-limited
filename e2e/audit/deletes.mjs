// Presses every delete button of a page and checks that it asks first, names the item, and deletes only after the yes.
// Nothing is really deleted: the request is stopped. Renew the sign-in first with crawl.mjs.
//   node e2e/audit/deletes.mjs <admin|staff|client> [path regex]
import { readFileSync } from 'node:fs';
import process from 'node:process';
import { chromium } from '@playwright/test';

const BASE = process.env.AUDIT_URL ?? 'http://127.0.0.1:8000';
const OUT = process.env.AUDIT_OUT ?? '/tmp/opticore-audit';
const [, , area = 'admin', only = '.'] = process.argv;
const paths = JSON.parse(readFileSync(`${OUT}/pages.json`, 'utf8'))[
    area
].filter((p) => new RegExp(only).test(p));
// The word on the button. These ask for a password in a dialog of their own, which is checked by hand.
const WORDS = /^(delete|remove|disconnect|erase)\b|×$/i;
const OWN_DIALOG =
    /^\/admin\/(orders|transactions|clients|tasks|customer-conversations|application-log|storage-cleanup)/;
const browser = await chromium.launch({
    args: ['--use-angle=gl', '--ignore-gpu-blocklist'],
});
let faults = 0;

async function check(path) {
    const context = await browser.newContext({
        viewport: { width: 1440, height: 900 },
        storageState: `${OUT}/${area}.session.json`,
    });
    const page = await context.newPage();
    const sent = [];
    page.setDefaultTimeout(4000);
    await page.route('**/*', (route) => {
        const req = route.request();

        if (req.method() === 'GET') {
            return route.continue();
        }

        const method = req.headers()['x-http-method-override'] ?? req.method();

        if (
            method === 'DELETE' ||
            /"_method":"delete"/i.test(req.postData() ?? '')
        ) {
            sent.push(req.url());
        }

        return route.abort();
    });
    await page.goto(BASE + path, { waitUntil: 'load', timeout: 30000 });
    await page.waitForTimeout(700);
    await page.evaluate(() =>
        document.querySelectorAll('details').forEach((d) => (d.open = true)),
    );

    // one button of each kind: a list repeats the same button in every row
    const names = await page.evaluate((source) => {
        const words = new RegExp(source, 'i');
        const seen = new Set();

        return [
            ...document.querySelectorAll(
                'main button, main [role=button], .client-glass button',
            ),
        ].flatMap((b, i) => {
            const name = (b.ariaLabel || b.innerText || b.title || '').trim();
            const group = `${words.test(b.title) ? b.title : name}|${b.className}|${b.closest('ul,table,section,details')?.className}`;

            if (
                !(words.test(name) || words.test(b.title)) ||
                b.disabled ||
                seen.has(group)
            ) {
                return [];
            }

            seen.add(group);
            b.dataset.del = String(i);

            return [[i, name]];
        });
    }, WORDS.source);

    for (const [i, name] of names) {
        const note = [];
        sent.length = 0;
        await page.locator(`[data-del="${i}"]`).dispatchEvent('click');
        await page.waitForTimeout(450);
        const dialog = page.getByRole('dialog').last();

        if (sent.length) {
            note.push('deleted at once');
        } else if (!(await dialog.isVisible().catch(() => false))) {
            // a row of a form that is not saved yet: Save or leaving the page decides
            const gone =
                !(await page.locator(`[data-del="${i}"]`).count()) ||
                (await page.locator('main form').count());
            note.push(gone ? '"only in the unsaved form"' : 'nothing happened');
        } else {
            const text = (await dialog.innerText()).replace(/\s+/g, ' ');

            // taking a person off a task asks for the reason instead
            if (/^Why /.test(text)) {
                console.log(`ok ${path} [${name.slice(0, 30)}] asks why`);
                await page.keyboard.press('Escape');
                await page.waitForTimeout(600);
                continue;
            }

            note.push(
                ...(/Delete this\?$|undefined|“”/.test(text) ||
                !/["“].+["”]|\d|(?:[Dd]elete|[Rr]emove) [A-Z]/.test(
                    text.replace('Delete this?', ''),
                )
                    ? ['no name']
                    : []),
            );
            await dialog
                .getByRole('button', {
                    name: /^(delete|remove|disconnect|erase|yes)/i,
                })
                .last()
                .click()
                .catch(() => note.push('no yes button'));
            await page.waitForTimeout(250);

            if (!sent.length) {
                note.push('yes did not delete');
            }

            note.push(`"${text.slice(0, 90)}"`);
            await page.waitForTimeout(500);
        }

        const bad = note.some((n) => !n.startsWith('"'));
        faults += bad ? 1 : 0;
        console.log(
            `${bad ? '!!' : 'ok'} ${path} [${name.slice(0, 30)}] ${note.join(' · ')}`,
        );
    }

    await context.close();
}

const jobs = paths.filter((p) => !OWN_DIALOG.test(p));
await Promise.all(
    [1, 2, 3].map(async () => {
        while (jobs.length) {
            const path = jobs.shift();
            await check(path).catch((e) =>
                console.log(`!! ${path} ${e.message.split('\n')[0]}`),
            );
        }
    }),
);
await browser.close();
console.log(`${faults} fault(s)`);
process.exitCode = faults ? 1 : 0;
