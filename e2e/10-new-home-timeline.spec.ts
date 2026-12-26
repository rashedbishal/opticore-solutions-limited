import { expect, test } from '@playwright/test';

/**
 * Visual regression for the new home (/): 15 screenshots along its whole scroll timeline.
 *
 * Made deterministic by freezing the page clock, seeding Math.random and driving the scroll with wheel notches
 * (deltaY 100 each). Left out: the random video parts (?off=swarm,reels) and Google Tag Manager (its script draws
 * from the seeded random numbers). Start Now is masked: under a frozen clock each animation-frame callback runs as
 * its own task, so its glass sometimes copies the wave canvas after it was cleared and shows a black pill (a test
 * artefact only; see docs/frontend-redesign/known-issues.md, H10).
 *
 * Needs a GPU for WebGL (software rendering takes minutes per screenshot). Regenerate deliberately after an
 * intended change: npx playwright test e2e/10-new-home-timeline.spec.ts --update-snapshots
 */
const STOPS = [0, 6, 14, 22, 26, 32, 40, 48, 56, 64, 72, 80, 86, 92, 98];

test.use({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
    launchOptions: {
        args: [
            '--enable-gpu',
            '--ignore-gpu-blocklist',
            '--use-angle=vulkan',
            '--enable-features=Vulkan',
            '--autoplay-policy=no-user-gesture-required',
        ],
    },
});

test('new home timeline looks as before', async ({ page }) => {
    test.setTimeout(10 * 60 * 1000);
    await page.route(/googletagmanager\.com/, (route) => route.abort());
    await page.addInitScript(() => {
        let seed = 1234567;
        Math.random = () => {
            seed = (seed * 1103515245 + 12345) % 2147483648;

            return seed / 2147483648;
        };
    });
    await page.clock.install({ time: new Date('2026-12-26T12:00:00Z') });
    await page.goto('/?off=swarm,reels', { waitUntil: 'load' });
    await page.clock.runFor(8000); // the logo intro

    await page.mouse.move(720, 300);
    let at = 0;

    for (const stop of STOPS) {
        while (at < stop) {
            await page.mouse.wheel(0, 100);
            await page.clock.runFor(60);
            at++;
        }

        await page.clock.runFor(1500); // the scroll eases to its target
        await page.waitForTimeout(400); // a video seek (real time)
        await expect(page).toHaveScreenshot(
            `notch-${String(stop).padStart(3, '0')}.png`,
            { mask: [page.locator('#startNow')], animations: 'allow' },
        );
    }
});
