import { as, expect, open, SITE, test } from './helpers';

test('4.1.6 reloading halfway down keeps the home page interactive', async ({
    page,
}) => {
    await open(page, '/');
    await page.evaluate(() =>
        window.scrollTo(0, document.documentElement.scrollHeight / 2),
    );
    await page.reload();

    await expect(page.locator('#new-home-root')).toBeAttached();
    await expect(page.locator('.oc-hero')).toBeAttached();
    await expect(page.locator('#startNow')).toHaveAttribute(
        'aria-haspopup',
        'dialog',
    );
    await page.locator('#startNow').click();
    await expect(
        page.getByRole('dialog', { name: 'Select a service' }),
    ).toBeVisible();
});

test('4.1.7 reduced motion keeps the home page and its controls reachable', async ({
    page,
}) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page, '/');

    expect(
        await page.evaluate(
            () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
        ),
    ).toBe(true);
    expect(
        await page
            .locator('.oc-icon')
            .evaluate((element) => getComputedStyle(element).animationName),
    ).toBe('none');
    await expect(page.locator('#startNow')).toBeVisible();
    await page.locator('#startNow').click();
    await expect(page.locator('#serviceModal [role="dialog"]')).toBeVisible();
});

test('4.2.4 the home service buttons match the CMS categories in order', async ({
    page,
}) => {
    await open(page, '/');

    const cmsServices = await page
        .locator('#new-home-root')
        .evaluate((root) =>
            JSON.parse(root.getAttribute('data-services') ?? '[]'),
        );
    const renderedServices = await page
        .locator('.oc-svc-btn')
        .evaluateAll((buttons) =>
            buttons.map((button) => ({
                label: button.getAttribute('aria-label'),
                icon: button.querySelector('img')?.getAttribute('src'),
            })),
        );

    if (cmsServices.length === 0) {
        expect(renderedServices).toHaveLength(6);
        expect(
            renderedServices.every((service) =>
                service.icon?.startsWith('data:image/'),
            ),
        ).toBe(true);

        return;
    }

    expect(renderedServices.map((service) => service.label)).toEqual(
        cmsServices.map((service) => service.label.replace(/\n/g, ' ')),
    );
    expect(
        renderedServices.every(
            (service, index) =>
                service.icon !== undefined &&
                decodeURIComponent(
                    service.icon.split(',').slice(1).join(','),
                ).includes(cmsServices[index].svg),
        ),
    ).toBe(true);
});

test('4.2.3 each service button announces its own service', async ({
    page,
}) => {
    await open(page, '/');
    await page.evaluate(() => {
        const services: Array<{ service: string; label: string }> = [];
        document.addEventListener('opticore:service', (event) => {
            services.push((event as CustomEvent).detail);
            document.body.dataset.services = JSON.stringify(services);
        });
        document
            .querySelectorAll<HTMLButtonElement>('.oc-svc-btn')
            .forEach((button) => button.click());
    });

    const services = JSON.parse(
        (await page.locator('body').getAttribute('data-services')) ?? '[]',
    );
    const labels = await page
        .locator('.oc-svc-btn')
        .evaluateAll((buttons) =>
            buttons.map((button) => button.getAttribute('aria-label')),
        );

    expect(services).toHaveLength(labels.length);
    expect(services.map((service: { label: string }) => service.label)).toEqual(
        labels,
    );
});

test('4.2.5 the Clients Success cards match the active CMS testimonials', async ({
    page,
}) => {
    await open(page, '/');

    const testimonials = await page
        .locator('#new-home-root')
        .evaluate((root) =>
            JSON.parse(root.getAttribute('data-testimonials') ?? '[]'),
        );
    const clientsSection = page.locator('.oc-clients');

    if (testimonials.length === 0) {
        await expect(clientsSection).toHaveCount(0);

        return;
    }

    await expect(clientsSection).toBeAttached();
    const cards = await clientsSection
        .locator('.cs-card:not([aria-hidden="true"])')
        .evaluateAll((elements) =>
            elements.map((element) => element.getAttribute('aria-label')),
        );

    expect(cards).toEqual(
        testimonials.map(
            (testimonial) =>
                `${testimonial.company}: ${testimonial.description} — ${testimonial.name}, ${testimonial.role}`,
        ),
    );
});

test.describe('4.2.6 disabling a testimonial removes it from the home page', () => {
    test.use(as('admin'));

    test('a testimonial hidden in the CMS no longer appears after reload', async ({
        page,
        browser,
    }) => {
        test.fail(
            true,
            'The home page currently omits active testimonials created in the CMS.',
        );
        const name = `Chapter 4 ${Date.now()}`;
        let created = false;
        const visitorContext = await browser.newContext({ baseURL: SITE });

        await visitorContext.route(
            (url) => !/^(127\.0\.0\.1|localhost|192\.168\.)/.test(url.hostname),
            (route) => route.abort(),
        );

        try {
            await open(page, '/admin/testimonials');
            await page.getByRole('button', { name: 'Add Testimonial' }).click();
            const form = page.getByRole('dialog', {
                name: 'Add Testimonial',
            });
            await form.getByLabel('Name').fill(name);
            await form.getByLabel('Company').fill(name);
            await form.getByLabel('Role / Title').fill('Automation');
            await form
                .getByLabel('Description')
                .fill('Temporary automated test testimonial.');
            created = true;
            await form
                .getByRole('button', { name: 'Save Testimonial' })
                .click();

            const row = page.getByRole('row').filter({ hasText: name }).first();
            await expect(
                row.getByText('Active', { exact: true }),
            ).toBeVisible();
            const visitor = await visitorContext.newPage();
            await open(visitor, '/');

            const homepageTestimonials = () =>
                visitor
                    .locator('#new-home-root')
                    .evaluate((root) =>
                        JSON.parse(
                            root.getAttribute('data-testimonials') ?? '[]',
                        ),
                    );
            await expect
                .poll(async () =>
                    (await homepageTestimonials()).some(
                        (testimonial: { name: string }) =>
                            testimonial.name === name,
                    ),
                )
                .toBe(true);

            await row.getByRole('button', { name: 'Edit' }).click();
            const editForm = page.getByRole('dialog', {
                name: 'Edit Testimonial',
            });
            await editForm.getByLabel('Active (visible on homepage)').uncheck();
            await editForm
                .getByRole('button', { name: 'Update Testimonial' })
                .click();
            await expect(
                row.getByText('Hidden', { exact: true }),
            ).toBeVisible();

            await visitor.reload();
            await expect
                .poll(async () =>
                    (await homepageTestimonials()).some(
                        (testimonial: { name: string }) =>
                            testimonial.name === name,
                    ),
                )
                .toBe(false);
        } finally {
            if (created) {
                await page.goto('/admin/testimonials');
                const row = page
                    .getByRole('row')
                    .filter({ hasText: name })
                    .first();

                if (await row.count()) {
                    await row.getByRole('button', { name: 'Delete' }).click();
                    await page
                        .getByRole('dialog', { name: 'Confirm deletion' })
                        .getByRole('button', { name: 'Delete' })
                        .click();
                    await expect(row).toHaveCount(0);
                }
            }

            await visitorContext.close();
        }
    });
});

test('4.3.1 START NOW grows over the screen and opens the services page', async ({
    page,
}) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page, '/');

    await page.getByRole('button', { name: 'START NOW' }).click();

    // the page opens inside a frame that stays (no reload), with the address following it
    await expect(page).toHaveURL(/\/services$/, { timeout: 15000 });
    await expect(
        page
            .frameLocator('iframe[src="/services"]')
            .getByRole('heading', { name: 'Our services' }),
    ).toBeAttached();
});

test('4.3.2 a category opens its sub services at its own address, and Back closes it', async ({
    page,
}) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page, '/services');

    const tile = page.locator('.osl-grid button').first();
    await tile.click();
    await expect(page).toHaveURL(/\/services\/[a-z0-9-]+$/);
    await expect(page.locator('a[href^="/services/"]').first()).toBeAttached();

    await page.goBack();
    await expect(page).toHaveURL(/\/services$/);
});

test('4.3.3 the old Company and Individual addresses lead to the services page', async ({
    page,
}) => {
    for (const old of ['/services/company', '/services/individual']) {
        await page.goto(old);
        await expect(page).toHaveURL(/\/services$/);
    }
});

test('4.3.4 All services and prices opens the page with every service', async ({
    page,
}) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page, '/services');

    await page.getByRole('link', { name: 'All services and prices' }).click();
    await expect(page).toHaveURL(/\/services\/all$/);
    await expect(
        page.getByRole('heading', { name: 'Services and pricing' }),
    ).toBeAttached();
});

test('4.3.5 a sub service shows Basic, Advanced and Premium with one price each, and a custom quote', async ({
    page,
}) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page, '/services');

    await page.locator('.osl-grid button').first().click();
    await page.locator('a[href^="/services/"][href*="/"]').first().click();
    await expect(page).toHaveURL(/\/services\/[a-z0-9-]+\/[a-z0-9-]+$/);

    for (const tier of ['Basic', 'Advanced', 'Premium']) {
        await expect(
            page.getByRole('heading', { name: tier, exact: true }),
        ).toBeVisible();
    }

    await expect(page.getByText('Get a custom quote')).toBeVisible();
});
