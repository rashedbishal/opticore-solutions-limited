import type { Locator, Page } from '@playwright/test';
import { expect, open, test } from './helpers';

// No page a visitor can open carries the assistant chat since the old website was removed.
test.skip(true, 'The visitor chat is on no public page');

const openChat = async (page: Page): Promise<Locator> => {
    await open(page, '/about-us');
    await page.mouse.move(10, 10);

    const trigger = page.locator('div.fixed.right-2.bottom-2 button').last();
    await expect(trigger).toBeVisible();
    await trigger.click();
    await expect(
        page.getByText(/i'm your opticore ai assistant/i),
    ).toBeVisible();

    return trigger;
};

test('4.7.1 the visitor chat opens beside its button and Escape returns focus', async ({
    page,
}) => {
    const trigger = await openChat(page);
    const panel = page.locator('[data-lenis-prevent]');
    await expect(panel).toBeVisible();
    await expect(
        page.getByRole('textbox', { name: 'Your message' }),
    ).toBeFocused();

    const triggerBounds = await trigger.boundingBox();
    const panelBounds = await panel.boundingBox();
    expect(triggerBounds).not.toBeNull();
    expect(panelBounds).not.toBeNull();
    expect(panelBounds!.y + panelBounds!.height).toBeLessThanOrEqual(
        triggerBounds!.y + 1,
    );

    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
    await expect(trigger).toBeFocused();
});

test('4.7.2 a suggested question receives a chat response', async ({
    page,
}) => {
    await page.route('**/chat', (route) =>
        route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({
                reply: 'This is a local test response.',
                session_id: 'playwright-session',
            }),
        }),
    );
    await openChat(page);

    await page
        .getByRole('button', { name: 'What services do you offer?' })
        .click();

    await expect(
        page.getByText('This is a local test response.'),
    ).toBeVisible();
});

test('4.7.4 empty input is ignored and long messages can be sent repeatedly', async ({
    page,
}) => {
    let responseCount = 0;
    await page.route('**/chat', (route) => {
        responseCount += 1;

        return route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({
                reply: `Reply ${responseCount}`,
                session_id: 'playwright-session',
            }),
        });
    });
    await openChat(page);

    const input = page.getByRole('textbox', { name: 'Your message' });
    await input.press('Enter');
    expect(responseCount).toBe(0);

    const longMessage = 'long message '.repeat(400);
    await input.fill(longMessage);
    await input.press('Enter');
    await expect(page.getByText('Reply 1', { exact: true })).toBeVisible();
    await expect(page.getByText(longMessage, { exact: true })).toBeVisible();

    for (let messageNumber = 2; messageNumber <= 11; messageNumber += 1) {
        await input.fill(`Message ${messageNumber}`);
        await input.press('Enter');
        await expect(
            page.getByText(`Reply ${messageNumber}`, { exact: true }),
        ).toBeVisible();
    }

    expect(responseCount).toBe(11);
});

test('4.7.5 reloading the page restores the open chat conversation', async ({
    page,
}) => {
    test.fail(
        true,
        'Known issue F-030: the chat conversation is not restored after a page reload.',
    );
    await page.route('**/chat', (route) =>
        route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({
                reply: 'The answer should survive a reload.',
                session_id: 'playwright-session',
            }),
        }),
    );
    await openChat(page);

    const input = page.getByRole('textbox', { name: 'Your message' });
    await input.fill('Remember this conversation');
    await input.press('Enter');
    await expect(
        page.getByText('The answer should survive a reload.'),
    ).toBeVisible();
    await page.reload();
    await openChat(page);

    await expect(page.getByText('Remember this conversation')).toBeVisible();
});
