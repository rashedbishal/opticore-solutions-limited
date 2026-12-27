// Shows the lock screen and both call windows in every state, with a pretended server and a pretended telephone line,
// and judges them. Nothing real is called, locked or saved.
//   node e2e/audit/calls.mjs [name-part]     only the states whose name contains this
//   AUDIT_SIZES=1440x900,375x667             the sizes (AUDIT_EVERY_SIZE=1 for all of sizes.mjs)
//   AUDIT_SHOTS=1                            also takes pictures into AUDIT_OUT/calls
//   AUDIT_DARK=1                             dark theme
import { mkdirSync } from 'node:fs';
import process from 'node:process';
import { chromium } from '@playwright/test';
import { SIZES } from './sizes.mjs';

const BASE = process.env.AUDIT_URL ?? 'http://127.0.0.1:8000';
const OUT = process.env.AUDIT_OUT ?? '/tmp/opticore-audit';
const sizes = process.env.AUDIT_EVERY_SIZE
    ? SIZES.map(([, w, h]) => [w, h])
    : (process.env.AUDIT_SIZES ?? '1440x900,375x667,844x390')
          .split(',')
          .map((s) => s.split('x').map(Number));

const call = (more = {}) => ({
    id: 'c1',
    status: 'ringing',
    direction: 'inbound',
    claimed_by_me: false,
    lead: {
        id: 'l1',
        name: 'Tasnim Rahman Chowdhury',
        phone: '8801712345678',
        identifier: 'LEAD-000123',
    },
    assignee_name: 'Nadia Islam',
    receiving_as: 'backup_fallback',
    expires_in_seconds: 41,
    connected_at: null,
    ...more,
});
const other = call({
    id: 'c2',
    lead: { id: 'l2', name: null, phone: '8801898765432', identifier: null },
    receiving_as: 'assignee',
});
const refuse = {
    status: 500,
    json: {
        error: {
            code: 'x',
            message: 'WhatsApp did not answer. Try again in a moment.',
            retryable: true,
        },
    },
};
const ok = (sdp) => ({
    json: {
        data: {
            call: { id: 'c1', status: 'ringing' },
            session: { sdp_type: 'offer', sdp },
        },
    },
});

// name, area, page, how to get there
const lead = (p) =>
    p.evaluate(() =>
        window.dispatchEvent(
            new CustomEvent('cms:start-call', {
                detail: { leadId: 'l1', leadName: 'Tasnim Rahman Chowdhury' },
            }),
        ),
    );
const ring = (p, video = false) =>
    p.evaluate(
        (v) =>
            window.dispatchEvent(
                new CustomEvent('staff-call', {
                    detail: {
                        people: [
                            { id: 2, name: 'Nadia Islam' },
                            { id: 3, name: 'Tanvir Ahmed' },
                        ],
                        video: v,
                    },
                }),
            ),
        video,
    );
const signal = (p, type, more = {}) =>
    p.evaluate((s) => window.__signal?.(s), {
        signal: {
            call: 7,
            type,
            video: false,
            from: 2,
            name: 'Nadia Islam',
            data: { type, sdp: 'x' },
            ...more,
        },
    });
const press = (p, name) =>
    p.getByRole('button', { name, exact: true }).first().dispatchEvent('click');
// Tab, Shift+Tab, Escape and a press outside: the lock stays and keeps the focus.
const walk = async (p) => {
    const inside = () =>
        p.evaluate(
            () =>
                !!document.activeElement?.closest(
                    '[role=dialog][aria-label="Screen locked"]',
                ),
        );

    await p.fill('#lock-secret', '12');

    for (const key of [
        'Tab',
        'Tab',
        'Tab',
        'Tab',
        'Tab',
        'Shift+Tab',
        'Shift+Tab',
        'Shift+Tab',
        'Shift+Tab',
        'Escape',
    ]) {
        await p.keyboard.press(key);

        if (!(await inside())) {
            throw new Error(`${key} left the lock window`);
        }
    }

    await p.mouse.click(5, 5);

    if ((await p.inputValue('#lock-secret')) !== '12') {
        throw new Error('the lock lost what was typed');
    }
};
const STATES = [
    ['cms-ringing', 'admin', '/admin/leads', { calls: [call()] }],
    ['cms-two-ringing', 'admin', '/admin/leads', { calls: [call(), other] }],
    [
        'cms-live',
        'admin',
        '/admin/leads',
        { calls: [call()] },
        (p) => press(p, 'Answer'),
    ],
    [
        'cms-muted',
        'admin',
        '/admin/leads',
        { calls: [call()] },
        async (p) => {
            await press(p, 'Answer');
            await press(p, 'Mute');
        },
    ],
    [
        'cms-failed',
        'admin',
        '/admin/leads',
        { calls: [call()], fail: true },
        (p) => press(p, 'Answer'),
    ],
    [
        'cms-blocked-mic',
        'admin',
        '/admin/leads',
        { calls: [call()], mic: false },
        (p) => press(p, 'Answer'),
    ],
    [
        'cms-calling-out',
        'admin',
        '/admin/leads',
        { calls: [call({ direction: 'outbound', claimed_by_me: true })] },
        lead,
    ],
    ['staff-incoming', 'staff', '/staff/chat', {}, (p) => signal(p, 'ring')],
    [
        'staff-incoming-video',
        'staff',
        '/staff/chat',
        {},
        (p) => signal(p, 'ring', { video: true }),
    ],
    ['staff-calling', 'staff', '/staff/chat', {}, (p) => ring(p)],
    [
        'staff-live',
        'staff',
        '/staff/chat',
        {},
        async (p) => {
            await ring(p);
            await p.waitForTimeout(300);
            await signal(p, 'offer');
            await signal(p, 'offer', { from: 3, name: 'Tanvir Ahmed' });
        },
    ],
    [
        'staff-live-video',
        'staff',
        '/staff/chat',
        {},
        async (p) => {
            await ring(p, true);
            await p.waitForTimeout(300);
            await signal(p, 'offer');
            await signal(p, 'offer', { from: 3, name: 'Tanvir Ahmed' });
        },
    ],
    ['staff-problem', 'staff', '/staff/chat', { mic: false }, (p) => ring(p)],
    ['lock', 'staff', '/staff/tasks', { locked: true }, walk],
    ['lock-cms', 'admin', '/admin/orders', { locked: true }],
    [
        'lock-wrong-pin',
        'staff',
        '/staff/tasks',
        { locked: true },
        async (p) => {
            await p.fill('#lock-secret', '0000');
            await p.keyboard.press('Enter');
        },
    ],
];

const judge = () => {
    const box = [
        ...document.querySelectorAll(
            '[role=dialog],[role=alertdialog],[role=alert]',
        ),
    ].filter((e) => {
        const r = e.getBoundingClientRect();

        return r.width > 0 && !e.hidden;
    });
    const loose = document.querySelector('[class*="z-[150]"]');
    const root = loose ?? box[0];

    if (!root) {
        return ['nothing on screen'];
    }

    const out = [];
    const r = root.getBoundingClientRect();
    const [W, H] = [innerWidth, innerHeight];

    if (r.left < -1 || r.top < -1 || r.right > W + 1 || r.bottom > H + 1) {
        out.push(
            `off screen ${[r.left, r.top, r.right, r.bottom].map(Math.round)}`,
        );
    }

    for (const b of root.querySelectorAll('button,a,input')) {
        const q = b.getBoundingClientRect();
        const name = (b.ariaLabel ?? b.textContent ?? '').trim() || b.id;

        if (q.width === 0) {
            continue;
        }

        if (!name) {
            out.push('button without a name');
        }

        if (b.tagName === 'BUTTON' && (q.height < 40 || q.width < 24)) {
            out.push(
                `small "${name}" ${Math.round(q.width)}x${Math.round(q.height)}`,
            );
        }

        const top = document.elementFromPoint(
            q.x + q.width / 2,
            q.y + q.height / 2,
        );

        if (
            q.bottom <= H &&
            q.top >= 0 &&
            top &&
            !b.contains(top) &&
            !top.contains(b)
        ) {
            out.push(
                `covered "${name}" by ${top.tagName}.${String(top.className).slice(0, 40)}`,
            );
        }
    }

    for (const e of root.querySelectorAll('*')) {
        if (
            [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()) &&
            parseFloat(getComputedStyle(e).fontSize) < 11
        ) {
            out.push(
                `text ${getComputedStyle(e).fontSize}: ${e.textContent.trim().slice(0, 25)}`,
            );
        }
    }

    if (
        !root.closest('[role]') &&
        !root.querySelector(
            '[role=dialog],[role=alertdialog],[role=alert],[role=status],[aria-live]',
        )
    ) {
        out.push('not announced');
    }

    return out;
};

// A pretended microphone, line and live connection.
const pretend = ({ mic, dark }) => {
    if (dark) {
        localStorage.setItem('theme', 'dark');
    }

    const media = () =>
        mic
            ? Promise.resolve(document.createElement('canvas').captureStream())
            : Promise.reject(new Error('NotAllowedError'));
    Object.defineProperty(navigator, 'mediaDevices', {
        value: {
            getUserMedia: media,
            getDisplayMedia: media,
            enumerateDevices: async () => [],
        },
    });
    window.RTCPeerConnection = class {
        connectionState = 'new';
        addTrack() {}
        getSenders() {
            return [];
        }
        close() {}
        async createOffer() {
            return { type: 'offer', sdp: 'x' };
        }
        async createAnswer() {
            return { type: 'answer', sdp: 'x' };
        }
        async addIceCandidate() {}
        async setRemoteDescription() {
            setTimeout(
                () => this.ontrack?.({ streams: [new MediaStream()] }),
                20,
            );
        }
        async setLocalDescription() {
            setTimeout(() => {
                this.connectionState = 'connected';
                this.onconnectionstatechange?.();
            }, 60);
        }
    };
};

async function show(browser, [name, area, path, opts, go]) {
    const [[w, h]] = sizes;
    const context = await browser.newContext({
        viewport: { width: w, height: h },
        hasTouch: w < 1025,
        colorScheme: process.env.AUDIT_DARK ? 'dark' : 'light',
        storageState: `${OUT}/${area}.session.json`,
    });
    const page = await context.newPage();
    page.setDefaultTimeout(6000);
    const notes = [];
    page.on('pageerror', (e) => notes.push(`error ${e.message.slice(0, 120)}`));
    await page.addInitScript(pretend, {
        mic: opts.mic !== false,
        dark: !!process.env.AUDIT_DARK,
    });

    // Nothing that changes anything reaches the server.
    await page.route('**/*', async (route) => {
        const req = route.request();
        const url = req.url();

        if (url.includes('/leads/calls/active')) {
            return route.fulfill({
                json: {
                    data: {
                        calls: opts.calls ?? [],
                        push_public_key: null,
                        ringtone_url: null,
                        calling_app: {
                            paired: false,
                            browser_marker_hash: null,
                            deep_link_scheme: 'x',
                        },
                        heartbeat_seconds: 15,
                        poll_seconds: 5,
                        staleness_seconds: 30,
                    },
                },
            });
        }

        if (req.method() !== 'GET' && !url.includes('/broadcasting/auth')) {
            if (url.includes('/screen/lock')) {
                return route.fulfill({ json: { locked: true } });
            }

            if (url.includes('/screen/unlock')) {
                return route.fulfill({
                    status: 422,
                    json: {
                        errors: {
                            secret: ['That PIN is not right. 4 tries left.'],
                        },
                    },
                });
            }

            if (url.includes('/staff/calls')) {
                return route.fulfill({ json: { id: 7, peers: [] } });
            }

            return route.fulfill(opts.fail ? refuse : ok('x'));
        }

        return route.continue();
    });

    try {
        await page.goto(BASE + path, { waitUntil: 'domcontentloaded' });
        await page
            .waitForSelector('html.cms-gl', { timeout: 15000 })
            .catch(() => notes.push('no glass'));
        await page
            .waitForFunction(
                () =>
                    !document
                        .elementFromPoint(innerWidth / 2, innerHeight / 2)
                        ?.closest('.cms-spinner-veil'),
            )
            .catch(() => notes.push('still loading'));
        await page.waitForTimeout(300);

        // Hands a message to the staff call window as the live connection would.
        await page.evaluate(() => {
            window.__signal = (message) => {
                const pusher = window.__echoInstance?.connector?.pusher;
                pusher
                    ?.allChannels()
                    .filter((c) => c.name.includes('staff.calls'))
                    .forEach((c) =>
                        c.emit('App\\Events\\StaffCallSignal', message),
                    );

                return !!pusher;
            };
        });

        if (opts.locked) {
            await page.evaluate(() =>
                window.dispatchEvent(new Event('opticore:lock-screen')),
            );
            await page.waitForTimeout(500);
        }

        await go?.(page);
        await page.waitForTimeout(700);

        // one open page is resized: that is also how a phone turned on its side sees it
        for (const [width, height] of sizes) {
            await page.setViewportSize({ width, height });
            await page.waitForTimeout(process.env.AUDIT_SHOTS ? 900 : 200);
            const found = await page.evaluate(judge);
            notes.push(...found.map((n) => `${width}x${height} ${n}`));

            if (process.env.AUDIT_SHOTS) {
                await page.screenshot({
                    path: `${OUT}/calls/${name}_${width}x${height}${process.env.AUDIT_DARK ? '_dark' : ''}.png`,
                });
            }
        }
    } catch (e) {
        notes.push(`FAILED ${e.message.split('\n')[0]}`);
    }

    await context.close();
    console.log(
        `${notes.length ? '!!' : 'ok'} ${name} (${sizes.length} sizes)${notes.map((n) => `\n     ${n}`).join('')}`,
    );
}

mkdirSync(`${OUT}/calls`, { recursive: true });
const jobs = STATES.filter(([n]) => n.includes(process.argv[2] ?? ''));
const browser = await chromium.launch({
    args: ['--use-angle=gl', '--ignore-gpu-blocklist'],
});
await Promise.all(
    [1, 2, 3].map(async () => {
        while (jobs.length) {
            await show(browser, jobs.shift());
        }
    }),
);
await browser.close();
