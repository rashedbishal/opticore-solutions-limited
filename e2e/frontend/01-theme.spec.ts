import type { Page } from '@playwright/test';
import { SIZES } from '../audit/sizes.mjs';
import { as, expect, open, test } from './helpers';

// the real glass, drawn by the graphics card
test.use({
    ...as('admin'),
    launchOptions: { args: ['--use-angle=gl', '--ignore-gpu-blocklist'] },
});

const bell = (page: Page) =>
    page.getByRole('button', { name: 'Notifications' });

/** Shares of nearly black and pure white pixels in a picture of the page, and the picture as small grey values. */
async function look(page: Page) {
    const shot = (await page.screenshot({ type: 'png' })).toString('base64');

    return page.evaluate(async (data) => {
        const image = new Image();
        image.src = `data:image/png;base64,${data}`;
        await image.decode();
        const canvas = document.createElement('canvas');
        canvas.width = 160;
        canvas.height = 100;
        const ctx = canvas.getContext('2d')!;
        ctx.drawImage(image, 0, 0, 160, 100);
        const { data: px } = ctx.getImageData(0, 0, 160, 100);
        const grey: number[] = [];

        for (let i = 0; i < px.length; i += 4) {
            grey.push((px[i] + px[i + 1] + px[i + 2]) / 3);
        }

        return {
            grey,
            black: grey.filter((v) => v < 20).length / grey.length,
            white: grey.filter((v) => v > 253).length / grey.length,
        };
    }, shot);
}

const change = (a: number[], b: number[]) =>
    a.reduce((sum, v, i) => sum + Math.abs(v - b[i]), 0) / a.length;

test('1.1.1 the glass stands over a moving background, with no black or empty boxes', async ({
    page,
}) => {
    test.setTimeout(180_000);
    await open(page, '/admin/dashboard');
    await expect(page.locator('html')).toHaveClass(/cms-gl/);
    await page.waitForTimeout(2000);
    const processingCard = page
        .getByRole('heading', { name: 'Processing' })
        .locator('xpath=../..');
    await expect(processingCard.locator('svg.animate-spin')).toHaveCount(0);

    for (const [size, width, height] of SIZES) {
        await page.setViewportSize({ width, height });
        await expect(
            processingCard.locator('svg.animate-spin'),
            `${size}: Processing icon should remain static`,
        ).toHaveCount(0);
    }

    await page.setViewportSize({ width: 1440, height: 900 });
    expect(
        await page
            .locator('[data-gl]')
            .evaluateAll(
                (all) => all.filter((el) => el.getClientRects().length).length,
            ),
    ).toBeGreaterThan(5);
    const first = await look(page);
    expect(first.black).toBeLessThan(0.02);
    expect(first.white).toBeLessThan(0.3);
    await page.waitForTimeout(1500);
    const second = await look(page);
    expect(change(first.grey, second.grey)).toBeGreaterThan(0.02);
});

test('1.1.5 a button pressed and dragged away does not act', async ({
    page,
}) => {
    await open(page, '/admin/invoices');
    await page.waitForTimeout(1500);
    const box = (await bell(page).boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x - 90, box.y + 120, { steps: 8 });
    await page.waitForTimeout(200);
    await page.mouse.up();
    await page.waitForTimeout(900);
    await expect(bell(page)).toHaveAttribute('aria-expanded', 'false');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    // back in its place, and it still works
    const after = (await bell(page).boundingBox())!;
    expect(Math.abs(after.x - box.x)).toBeLessThan(1);
    expect(Math.abs(after.y - box.y)).toBeLessThan(1);
    await bell(page).click();
    await expect(bell(page)).toHaveAttribute('aria-expanded', 'true');
});

test('1.1.6 ten quick presses act ten times and the glass lets go', async ({
    page,
}) => {
    await open(page, '/admin/invoices');
    await page.waitForTimeout(1500);
    await page.evaluate(() => {
        const button = [
            ...document.querySelectorAll('[aria-haspopup="dialog"]'),
        ].find((el) =>
            /Notifications/.test(
                el.getAttribute('aria-label') ?? el.textContent ?? '',
            ),
        )!;
        const seen: string[] = [];
        (window as unknown as { seen: string[] }).seen = seen;
        new MutationObserver(() =>
            seen.push(button.getAttribute('aria-expanded')!),
        ).observe(button, { attributeFilter: ['aria-expanded'] });
    });
    const box = (await bell(page).boundingBox())!;

    for (let i = 0; i < 10; i++) {
        await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
        await page.waitForTimeout(60);
    }

    await page.waitForTimeout(900);
    expect(
        await page.evaluate(
            () => (window as unknown as { seen: string[] }).seen.length,
        ),
    ).toBe(10);
    await expect(bell(page)).toHaveAttribute('aria-expanded', 'false');
    const after = (await bell(page).boundingBox())!;
    expect(Math.abs(after.width - box.width)).toBeLessThan(1);
});
