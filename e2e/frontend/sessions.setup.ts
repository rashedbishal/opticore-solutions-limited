import type { Area } from './helpers';
import { existsSync } from 'node:fs';
import { expect, homeOf, PASSWORD, session, signIn, test } from './helpers';

// One sign-in per account, kept between runs: signing in is limited to a few times a minute.
for (const area of ['admin', 'staff', 'client'] as Area[]) {
    test(`session: ${area}`, async ({ browser }) => {
        expect(PASSWORD, 'AUDIT_PASSWORD is not set').toBeTruthy();

        if (existsSync(session(area))) {
            const old = await browser.newContext({
                storageState: session(area),
            });
            const reply = await old.request.get(homeOf(area), {
                maxRedirects: 0,
            });
            await old.close();

            if (reply.status() === 200) {
                return;
            }
        }

        const context = await browser.newContext();
        await signIn(await context.newPage(), area);
        await context.storageState({ path: session(area) });
        await context.close();
    });
}
