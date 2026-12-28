// Measures how smoothly a page scrolls with the real glass on: frame times while the wheel turns, the time the glass
// engine itself takes, and the slowest frames. node e2e/audit/scroll.mjs <admin|staff|client> <path> [width height]
import process from 'node:process';
import { chromium } from '@playwright/test';

const [area, path, width = '1440', height = '900'] = process.argv.slice(2);
const OUT = process.env.AUDIT_OUT ?? 'test-results/audit';
const BASE = process.env.AUDIT_URL ?? 'http://127.0.0.1:8000';
const browser = await chromium.launch({
    args: [
        '--use-angle=gl',
        '--ignore-gpu-blocklist',
        '--enable-gpu-rasterization',
    ],
});
const context = await browser.newContext({
    storageState: `${OUT}/${area}.session.json`,
    viewport: { width: +width, height: +height },
});
await context.route(
    (url) => !/^(127\.0\.0\.1|localhost|192\.168\.)/.test(url.hostname),
    (route) => route.abort(),
);
const page = await context.newPage();
await page.goto(BASE + path);
await page.waitForTimeout(3000);
await page.evaluate(() => {
    const w = window;
    w.times = [];
    w.work = [];
    const raf = w.requestAnimationFrame.bind(w);
    w.requestAnimationFrame = (fn) =>
        raf((t) => {
            const a = performance.now();
            fn(t);
            w.work.push(performance.now() - a);
        });
    let last = 0;
    const tick = (t) => {
        if (last) {
            w.times.push(t - last);
        }

        last = t;
        raf(tick);
    };
    raf(tick);
});
const sum = (list) => {
    const s = [...list].sort((a, b) => a - b);
    const at = (q) => (s[Math.floor(s.length * q)] ?? 0).toFixed(1);

    return `middle ${at(0.5)} ms, slow (95%) ${at(0.95)} ms, worst ${(s.at(-1) ?? 0).toFixed(1)} ms, frames ${s.length}`;
};
const read = async (name) => {
    const [times, work] = await page.evaluate(() => {
        const r = [window.times, window.work];
        window.times = [];
        window.work = [];

        return r;
    });
    console.log(`${name}: between frames ${sum(times)}`);
    console.log(`${name}: work in a frame ${sum(work.filter((v) => v > 0.2))}`);
};
console.log(
    path,
    `${width}x${height}`,
    await page.evaluate(() => ({
        gpu: (() => {
            const gl = document.createElement('canvas').getContext('webgl');
            const info = gl?.getExtension('WEBGL_debug_renderer_info');

            return info && gl.getParameter(info.UNMASKED_RENDERER_WEBGL);
        })(),
        pieces: document.querySelectorAll('[data-gl]').length,
        canvas: [...document.querySelectorAll('canvas')].map(
            (c) => `${c.width}x${c.height}`,
        ),
        height: document.documentElement.scrollHeight,
    })),
);
await page.waitForTimeout(1500);
await read('resting');
await page.mouse.move(+width * 0.6, +height * 0.6);
await page.waitForTimeout(300);
await read('ignore');

for (let i = 0; i < 60; i++) {
    await page.mouse.wheel(0, i < 30 ? 60 : -60);
    await page.waitForTimeout(16);
}

await read('scrolling');
await browser.close();
