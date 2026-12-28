import { expect, open, test } from './helpers';

const OLD_PUBLIC_PAGES = [
    '/old-web/',
    '/old-web/about-us',
    '/old-web/career',
    '/old-web/contact',
    '/old-web/faq',
    '/old-web/message-from-md',
    '/old-web/privacy-policy',
    '/old-web/terms-conditions',
    '/old-web/hire-us',
    '/old-web/portfolio',
    '/old-web/blogs',
] as const;

for (const path of OLD_PUBLIC_PAGES) {
    test(`4.6.1 ${path} opens without an HTTP error`, async ({ page }) => {
        const response = await page.goto(path);

        expect(response?.status(), path).toBeLessThan(400);
        await expect(page.locator('body')).not.toBeEmpty();
    });
}

for (const path of ['/contact', '/faq', '/portfolio'] as const) {
    test(`4.6.2 legacy ${path} address leads to its /old-web page`, async ({
        page,
    }) => {
        await open(page, path);

        await expect(page).toHaveURL(new RegExp(`/old-web${path}$`));
    });
}
