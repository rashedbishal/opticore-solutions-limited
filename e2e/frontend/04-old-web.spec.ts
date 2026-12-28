import { createHmac } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, open, SITE, test } from './helpers';

const OLD_PUBLIC_PAGES = [
    '/old-web/',
    '/old-web/about-us',
    '/old-web/career',
    '/old-web/contact',
    '/old-web/faq',
    '/old-web/message-from-md',
    '/old-web/privacy-policy',
    '/old-web/terms-conditions',
    '/old-web/portfolio-search',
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

for (const path of [
    '/blogs',
    '/about-us',
    '/career',
    '/contact',
    '/faq',
    '/message-from-md',
    '/privacy-policy',
    '/terms-conditions',
    '/hire-us',
    '/portfolio',
    '/portfolio-search',
    '/portfolio-item/1',
    '/portfolio/video-editing/wedding-video-editing',
    '/hire-us/video-editing/wedding-video-editing',
    '/contact?source=chapter-four',
] as const) {
    test(`4.6.2 legacy ${path} address leads to its /old-web page`, async ({
        request,
    }) => {
        const response = await request.get(path, { maxRedirects: 0 });

        expect(response.status()).toBe(301);
        const destination = new URL(response.headers().location!);
        expect(`${destination.pathname}${destination.search}`).toBe(
            `/old-web${path}`,
        );
    });
}

for (const [path, destination] of [
    [
        '/portfolio/video-editing/weading-video-editing',
        '/old-web/portfolio/video-editing/wedding-video-editing',
    ],
    [
        '/hire-us/video-editing/weading-video-editing',
        '/old-web/hire-us/video-editing/wedding-video-editing',
    ],
] as const) {
    test(`4.6.2 legacy typo ${path} leads to its corrected /old-web page`, async ({
        page,
    }) => {
        await page.goto(path);

        await expect(page).toHaveURL(new RegExp(`${destination}$`));
    });
}

test('4.6.3 the contact form accepts good values and shows its thank-you state', async ({
    page,
}) => {
    let posted = false;
    await page.route('**/api/contact', async (route) => {
        posted = true;

        await route.fulfill({
            status: 303,
            headers: { location: '/old-web/contact' },
        });
    });
    await open(page, '/old-web/contact');

    const form = page.locator('form').filter({
        has: page.getByLabel('Full Name'),
    });
    await form.getByLabel('Full Name').fill('Chapter Four Visitor');
    await form.getByLabel('Email Address').fill('chapter-four@example.test');
    await form.getByLabel('Subject').fill('Automated contact test');
    await form
        .getByLabel('Your Message')
        .fill('A test message; the network request is intercepted.');
    await form.getByRole('button', { name: 'Submit contact form' }).click();

    await expect(
        page.getByRole('heading', { name: 'Message Received' }),
    ).toBeVisible();
    await expect(page.getByText('Thank you for reaching out.')).toBeVisible();
    expect(posted).toBe(true);
});

test('4.6.4 empty and invalid contact submissions show errors without losing entered text', async ({
    page,
}) => {
    let posted = false;
    await page.route('**/api/contact', (route) => {
        posted = true;

        return route.abort();
    });
    await open(page, '/old-web/contact');

    const form = page.locator('form').filter({
        has: page.getByLabel('Full Name'),
    });
    await form.evaluate((element: HTMLFormElement) => {
        element.noValidate = true;
    });
    await form.getByRole('button', { name: 'Submit contact form' }).click();
    await expect(form.getByText('Name is required.')).toBeVisible();
    await expect(
        form.getByText('Please enter a valid email address with a domain.'),
    ).toBeVisible();
    await expect(form.getByText('Subject is required.')).toBeVisible();
    await expect(form.getByText('Message is required.')).toBeVisible();

    await form.getByLabel('Full Name').fill('Visitor with Invalid Email');
    await form.getByLabel('Email Address').fill('not-an-email');
    await form.getByLabel('Subject').fill('Still typed');
    await form.getByLabel('Your Message').fill('This text must remain.');
    await form.getByRole('button', { name: 'Submit contact form' }).click();

    await expect(
        form.getByText('Please enter a valid email address with a domain.'),
    ).toBeVisible();
    await expect(form.getByLabel('Full Name')).toHaveValue(
        'Visitor with Invalid Email',
    );
    await expect(form.getByLabel('Email Address')).toHaveValue('not-an-email');
    await expect(form.getByLabel('Subject')).toHaveValue('Still typed');
    await expect(form.getByLabel('Your Message')).toHaveValue(
        'This text must remain.',
    );
    expect(posted).toBe(false);
});

test('4.6.5 portfolio filters a category, searches for an item and opens it', async ({
    page,
}) => {
    await open(page, '/old-web/portfolio');
    const category = page
        .locator('section a[href^="/old-web/portfolio/"]')
        .first();
    await expect(category).toBeVisible();
    const categoryUrl = await category.getAttribute('href');
    expect(categoryUrl).toBeTruthy();
    await open(page, categoryUrl!);

    const subCategoryButtons = page.locator('section button');
    await expect(subCategoryButtons.first()).toBeVisible();

    if ((await subCategoryButtons.count()) > 1) {
        await subCategoryButtons.nth(1).click();
        await expect(subCategoryButtons.nth(1)).toHaveClass(/neo-btn-primary/);
    }

    const itemLink = page
        .getByRole('link', {
            name: /^View .+ full screen$/,
        })
        .first();
    await expect(itemLink).toBeVisible();
    const itemTitle = (await itemLink.getAttribute('aria-label'))!
        .replace(/^View /, '')
        .replace(/ full screen$/, '');
    await open(
        page,
        `/old-web/portfolio-search?q=${encodeURIComponent(itemTitle)}`,
    );
    const result = page.getByRole('link', { name: itemTitle, exact: true });
    await expect(result).toBeVisible();
    await result.click();
    await expect(page).toHaveURL(/\/old-web\/portfolio-item\/\d+$/);
    await expect(page.locator('body')).toContainText(itemTitle);
    await expect(page.getByRole('img', { name: 'Sample work' })).toBeVisible();
});

test('4.6.6 a Hire Us package shows its price and sends visitors to sign-in to order', async ({
    page,
}) => {
    await open(page, '/old-web/hire-us');
    const packageLink = page.locator('a[href^="/old-web/hire-us/"]').first();
    await expect(packageLink).toBeVisible();
    const packageName = (await packageLink.locator('h3').textContent())?.trim();
    const startingPrice = (
        await packageLink.getByText(/^Starts at /).textContent()
    )?.trim();
    const packageUrl = await packageLink.getAttribute('href');
    expect(packageName).toBeTruthy();
    expect(startingPrice).toMatch(/^Starts at \S/);
    expect(packageUrl).toBeTruthy();

    const categorySlug = packageUrl!.split('/')[3];
    await open(page, `/old-web/${categorySlug}`);
    await expect(page).toHaveURL(new RegExp(`/old-web/${categorySlug}$`));
    await expect(page.locator('main h1').first()).toBeVisible();

    await open(page, packageUrl!);
    await expect(
        page.getByRole('heading', { name: packageName! }),
    ).toBeVisible();
    await expect(
        page.getByRole('button', { name: 'Hire Now' }).first(),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Hire Now' }).first().click();
    await expect(page).toHaveURL(/\/login$/);
});

test('4.6.7 a visitor can upload a PDF and receive an application confirmation', async ({
    page,
}) => {
    let posted = false;
    await page.route('**/api/career/apply', async (route) => {
        posted = true;

        await route.fulfill({
            status: 303,
            headers: { location: '/old-web/career' },
        });
    });
    await open(page, '/old-web/career');
    await page
        .getByRole('button', { name: /^Apply for / })
        .first()
        .click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Name').fill('Chapter Four Applicant');
    await dialog.getByLabel('Phone').fill('1234567890');
    await dialog.getByLabel('Email').fill('applicant@example.test');
    await dialog.locator('#resume-upload').setInputFiles({
        name: 'chapter-four-resume.pdf',
        mimeType: 'application/pdf',
        buffer: Buffer.from('%PDF-1.4\n% Chapter 4 test PDF\n%%EOF'),
    });
    await expect(
        dialog.getByText('chapter-four-resume.pdf', { exact: true }),
    ).toBeVisible();
    await dialog
        .getByRole('button', { name: 'Submit career application' })
        .click();

    await expect(dialog.getByText('Application received')).toBeVisible();
    expect(posted).toBe(true);
});

test('4.6.8 the blog category filter narrows the list and a post opens', async ({
    page,
}) => {
    await open(page, '/old-web/blogs');
    const allPosts = page.locator('main article');
    await expect(allPosts.first()).toBeVisible();
    const category = (
        await allPosts.first().locator('a span').first().textContent()
    )?.trim();
    expect(category).toBeTruthy();
    await page
        .getByRole('button', { name: category!, exact: true })
        .last()
        .click();

    const posts = page.locator('main article');
    await expect(posts.first()).toBeVisible();
    await expect(posts.first()).toContainText(category!);
    const postTitle = (await posts.first().locator('h2').textContent())?.trim();
    await posts.first().getByRole('link', { name: 'Read More' }).click();

    await expect(page).toHaveURL(/\/old-web\/blog\/[^/]+$/);
    await expect(page.getByRole('heading', { name: postTitle! })).toBeVisible();
    await expect(page.locator('article img').first()).toBeVisible();
});

test('4.6.9 subscribing shows the inbox confirmation without sending email', async ({
    page,
}) => {
    await page.route('**/subscription/check**', (route) =>
        route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({ subscribed: false }),
        }),
    );
    await page.route('**/subscription/subscribe', (route) =>
        route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({ status: 'pending' }),
        }),
    );
    await open(page, '/old-web/about-us');

    await page
        .getByLabel('Email address for the newsletter')
        .fill('newsletter-chapter-four@example.test');
    await expect(page.getByRole('button', { name: 'Subscribe' })).toBeEnabled();
    await page.getByRole('button', { name: 'Subscribe' }).click();

    const confirmation = page.getByRole('dialog', { name: 'Subscribe' });
    await expect(
        confirmation.getByRole('heading', { name: 'Check your inbox' }),
    ).toBeVisible();
    await expect(confirmation).toContainText('confirmation link');
});

test('4.6.10 a valid unsubscribe link shows its confirmation', async ({
    page,
}) => {
    test.fail(
        true,
        'The valid link redirects to the standalone home page without showing the unsubscribe confirmation.',
    );
    const env = readFileSync('.env', 'utf8');
    const readSetting = (name: string) =>
        process.env[name] ??
        env
            .match(new RegExp(`^${name}=(.*)$`, 'm'))?.[1]
            ?.replace(/^["']|["']$/g, '');
    const configuredKey = readSetting('APP_KEY');
    expect(
        configuredKey,
        'APP_KEY is needed to sign a local confirmation link',
    ).toBeTruthy();
    const key = Buffer.from(configuredKey!);
    const confirmationUrl = new URL('/subscription/confirm-unsubscribe', SITE);
    confirmationUrl.searchParams.set(
        'email',
        `unsubscribe-chapter-four-${Date.now()}@example.test`,
    );
    confirmationUrl.searchParams.set(
        'expires',
        String(Math.floor(Date.now() / 1000) + 3600),
    );
    confirmationUrl.searchParams.sort();
    confirmationUrl.searchParams.set(
        'signature',
        createHmac('sha256', key)
            .update(confirmationUrl.toString())
            .digest('hex'),
    );

    await page.goto(confirmationUrl.toString());

    await expect(
        page.getByRole('dialog', { name: 'Subscribe' }).getByRole('heading', {
            name: "You've been unsubscribed",
        }),
    ).toBeVisible();
});
