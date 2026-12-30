import { createHmac } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, open, SITE, test } from './helpers';

const COMPANY_PAGES = [
    '/about-us',
    '/career',
    '/contact',
    '/faq',
    '/privacy-policy',
    '/terms-conditions',
    '/blogs',
] as const;

for (const path of COMPANY_PAGES) {
    test(`4.6.1 ${path} opens without an HTTP error`, async ({ page }) => {
        const response = await page.goto(path);

        expect(response?.status(), path).toBeLessThan(400);
        await expect(page.locator('body')).not.toBeEmpty();
    });
}

for (const [path, destination] of [
    ['/old-web', '/'],
    ['/old-web/about-us', '/about-us?moved=1'],
    ['/old-web/contact?source=chapter-four', '/contact?source=chapter-four&moved=1'],
    ['/old-web/message-from-md', '/about-us'],
    ['/old-web/hire-us', '/services'],
    ['/portfolio/video-editing', '/services'],
    ['/video-editing', '/services/video-editing'],
] as const) {
    test(`4.6.2 the old address ${path} leads to ${destination}`, async ({
        request,
    }) => {
        const response = await request.get(path, { maxRedirects: 0 });

        expect(response.status()).toBe(301);
        const to = new URL(response.headers().location!, SITE);
        expect(`${to.pathname}${to.search}`).toBe(destination);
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
            headers: { location: '/contact' },
        });
    });
    await open(page, '/contact');

    const form = page.locator('form').filter({
        has: page.getByLabel('Full Name'),
    });
    await form.getByLabel('Full Name').fill('Chapter Four Visitor');
    await form.getByLabel('Email Address').fill('chapter-four@example.test');
    await form.getByLabel('Subject').fill('Automated contact test');
    await form
        .getByLabel('Your Message')
        .fill('A test message; the network request is intercepted.');
    await form.getByRole('button', { name: 'Send Message' }).click();

    await expect(
        page.getByRole('heading', { name: 'Message received' }),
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
    await open(page, '/contact');

    const form = page.locator('form').filter({
        has: page.getByLabel('Full Name'),
    });
    await form.evaluate((element: HTMLFormElement) => {
        element.noValidate = true;
    });
    await form.getByRole('button', { name: 'Send Message' }).click();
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
    await form.getByRole('button', { name: 'Send Message' }).click();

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

test('4.6.7 a visitor can upload a PDF and receive an application confirmation', async ({
    page,
}) => {
    let posted = false;
    await page.route('**/api/career/apply', async (route) => {
        posted = true;

        await route.fulfill({
            status: 303,
            headers: { location: '/career' },
        });
    });
    await open(page, '/career');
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
    await open(page, '/blogs');
    const posts = page.locator('.osp-posts > li');
    test.skip((await posts.count()) === 0, 'No blog posts in this database');

    const category = (
        await posts.first().locator('.osd-kicker').textContent()
    )?.trim();
    await page.getByRole('button', { name: category!, exact: true }).click();
    await expect(posts.first()).toContainText(category!);

    const postTitle = (await posts.first().locator('h2').textContent())?.trim();
    await posts.first().getByRole('link').click();

    await expect(page).toHaveURL(/\/blog\/[^/]+$/);
    await expect(page.getByRole('heading', { name: postTitle! })).toBeVisible();
});

// the company pages have no newsletter form since the old website was removed
test.skip('4.6.9 subscribing shows the inbox confirmation without sending email', async ({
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
    await open(page, '/about-us');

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
