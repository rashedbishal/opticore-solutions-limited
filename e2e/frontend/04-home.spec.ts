import { expect, open, test } from './helpers';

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

test('4.3.1 START NOW opens its labelled service dialog', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page, '/');

    await page.getByRole('button', { name: 'START NOW' }).click();

    await expect(page.locator('#serviceModal')).toBeVisible();
    await expect(
        page.getByRole('dialog', { name: 'Select a service' }),
    ).toBeVisible();
    await expect(page.locator('main')).toHaveJSProperty('inert', true);
});

test('4.3.4 Skip and continue announces that no service was selected', async ({
    page,
}) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page, '/');
    await page.evaluate(() => {
        document.addEventListener('opticore:continue', (event) => {
            document.body.dataset.continueDetail = JSON.stringify(
                (event as CustomEvent).detail,
            );
        });
    });

    await page.getByRole('button', { name: 'START NOW' }).click();
    await page.locator('#serviceModal .om-skip').click();

    expect(
        await page.locator('body').getAttribute('data-continue-detail'),
    ).toBe(JSON.stringify({ service: null, skipped: true }));
});

test('4.3.5 Escape and clicking outside close the dialog and release the page', async ({
    page,
}) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page, '/');

    await page.getByRole('button', { name: 'START NOW' }).click();
    await expect(page.locator('#serviceModal')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#serviceModal')).toBeHidden();
    await expect(page.locator('main')).toHaveJSProperty('inert', false);

    await page.getByRole('button', { name: 'START NOW' }).click();
    await expect(page.locator('#serviceModal')).toBeVisible();
    await page.locator('.om-shade').click({ position: { x: 2, y: 2 } });
    await expect(page.locator('#serviceModal')).toBeHidden();
    await expect(page.locator('main')).toHaveJSProperty('inert', false);
});
