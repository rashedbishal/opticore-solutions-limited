import { expect, open, test } from './helpers';

test('4.5.1 the home page exposes search and social metadata', async ({
    page,
}) => {
    test.fail(
        true,
        'Known issue F-028: the home page is missing its Open Graph sharing image.',
    );
    await open(page, '/');

    await expect(page).toHaveTitle('Opticore Solutions Ltd.');
    await expect(page.locator('meta[name="description"]')).toHaveAttribute(
        'content',
        /\S+/,
    );
    expect(
        await page.locator('link[rel="canonical"]').evaluate((link) => {
            const canonical = new URL(link.getAttribute('href') ?? '');

            return (
                canonical.origin === window.location.origin &&
                canonical.pathname === '/'
            );
        }),
    ).toBe(true);
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
        'content',
        /\S+/,
    );
});

test('4.5.3 sitemap and robots are available and sitemap addresses resolve', async ({
    request,
}) => {
    const sitemapResponse = await request.get('/sitemap.xml');
    const robotsResponse = await request.get('/robots.txt');

    expect(sitemapResponse.ok()).toBe(true);
    expect(robotsResponse.ok()).toBe(true);

    const sitemap = await sitemapResponse.text();
    const addresses = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(
        (match) => match[1],
    );
    expect(addresses.length).toBeGreaterThan(0);

    for (const address of addresses) {
        const url = new URL(address);
        const response = await request.get(`${url.pathname}${url.search}`);

        expect(
            response.status(),
            `Sitemap address did not resolve: ${address}`,
        ).toBeLessThan(400);
    }
});

test('4.5.4 opening the home page without JavaScript does not leave a blank page', async ({
    browser,
}) => {
    test.fail(
        true,
        'Known issue F-029: the home page has no server-rendered fallback when JavaScript is disabled.',
    );
    const context = await browser.newContext({ javaScriptEnabled: false });

    await context.route(
        (url) => !/^(127\.0\.0\.1|localhost|192\.168\.)/.test(url.hostname),
        (route) => route.abort(),
    );

    try {
        const page = await context.newPage();
        await page.goto('/');

        await expect(page.locator('body')).toContainText(
            /opticore|javascript|enable/i,
        );
    } finally {
        await context.close();
    }
});
