import { defineConfig, devices } from '@playwright/test';
import { SITE } from './e2e/frontend/helpers';

export default defineConfig({
    testDir: './e2e',
    fullyParallel: true,
    forbidOnly: !!process.env.CI,
    retries: process.env.CI ? 2 : 0,
    reporter: 'list',
    // Applies to every toHaveScreenshot() call (e2e/08-visual-regression.spec.ts):
    // animations 'disabled' finishes CSS transitions/animations before
    // capturing, and the pixel-ratio tolerance absorbs minor anti-aliasing/
    // font-rendering noise between machines — it does NOT cover JS-driven
    // (canvas/Framer Motion/GSAP) animation, which that spec masks/avoids
    // directly instead.
    expect: {
        toHaveScreenshot: {
            maxDiffPixelRatio: 0.02,
            animations: 'disabled',
        },
    },
    use: {
        baseURL: process.env.APP_URL || 'http://localhost:8000',
        headless: true,
        trace: 'on-first-retry',
        screenshot: 'only-on-failure',
        video: 'off',
    },
    projects: [
        {
            name: 'chromium',
            testIgnore: 'frontend/**',
            use: { ...devices['Desktop Chrome'] },
        },
        // The numbered tests of docs/frontend-redesign/testing: npm run test:frontend
        {
            name: 'frontend-sessions',
            testMatch: 'frontend/sessions.setup.ts',
            use: {
                baseURL: SITE,
                launchOptions: { args: ['--disable-3d-apis'] },
            },
        },
        {
            name: 'frontend',
            testMatch: 'frontend/*.spec.ts',
            timeout: 60_000,
            dependencies: ['frontend-sessions'],
            use: {
                ...devices['Desktop Chrome'],
                baseURL: SITE,
                viewport: { width: 1440, height: 900 },
                // the plain glass; the files that need the real one switch it on
                launchOptions: { args: ['--disable-3d-apis'] },
            },
        },
    ],
});
