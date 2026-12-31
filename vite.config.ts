import { createReadStream, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Plugin } from 'vite';
import inertia from '@inertiajs/vite';
import { wayfinder } from '@laravel/vite-plugin-wayfinder';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import laravel from 'laravel-vite-plugin';
import { defineConfig, loadEnv } from 'vite';
import { configDefaults } from 'vitest/config';

/**
 * Development only. A stylesheet asks for `url('/fonts/…')` or `url('/images/…')`; the dev server takes that for its
 * own address, and Laravel's plugin does not serve `public/` there, so the fonts and backgrounds were missing. Built
 * files are not affected.
 */
function servePublicFiles(): Plugin {
    const types: Record<string, string> = {
        woff2: 'font/woff2',
        webp: 'image/webp',
        png: 'image/png',
        jpg: 'image/jpeg',
        svg: 'image/svg+xml',
    };
    const root = resolve(process.cwd(), 'public');

    return {
        name: 'serve-public-files',
        apply: 'serve',
        configureServer(server) {
            server.middlewares.use((request, response, next) => {
                const path = decodeURIComponent(
                    (request.url ?? '').split('?')[0],
                );
                const file = resolve(root, `.${path}`);
                const type = types[file.split('.').pop() ?? ''];

                if (
                    !/^\/(fonts|images|new-home)\//.test(path) ||
                    !file.startsWith(`${root}/`) ||
                    !type ||
                    !existsSync(file)
                ) {
                    return next();
                }

                response.setHeader('Content-Type', type);
                response.setHeader('Access-Control-Allow-Origin', '*');
                createReadStream(file).pipe(response);
            });
        },
    };
}

export default defineConfig(({ command, mode }) => {
    // Browsers can't load assets from the 0.0.0.0 bind address, so advertise
    // the host from APP_URL (e.g. the LAN IP) as the dev server's public origin.
    const env = loadEnv(mode, process.cwd(), '');
    const devHost = new URL(env.APP_URL || 'http://localhost').hostname;

    return {
        plugins: [
            // Dev only: Inertia's server rendering writes stylesheet links with the dev
            // server's "local" address (localhost), which another device cannot reach, so
            // pages opened on a phone over the LAN had no styles. Put APP_URL's host first.
            {
                name: 'lan-stylesheets',
                configureServer(server) {
                    const listen = server.listen.bind(server);
                    server.listen = async (...args) => {
                        const started = await listen(...args);
                        server.resolvedUrls?.local.unshift(
                            `http://${devHost}:5173/`,
                        );

                        return started;
                    };
                },
            },
            laravel({
                input: [
                    'resources/css/app.css',
                    'resources/js/app.tsx',
                    'resources/js/new-home/main.tsx',
                ],
                refresh: true,
            }),
            inertia(),
            servePublicFiles(),
            react({
                babel: {
                    plugins: ['babel-plugin-react-compiler'],
                },
            }),
            tailwindcss(),
            wayfinder({
                formVariants: true,
            }),
        ],

        server: {
            host: '0.0.0.0',
            port: 5173,
            // `origin` and public/hot hardcode this port, so fail loudly
            // instead of silently moving to 5174 when it's taken.
            strictPort: true,
            origin: `http://${devHost}:5173`,
            watch: {
                // None of these affect the frontend; watching them just
                // burns CPU and can trigger spurious reloads.
                ignored: [
                    '**/.agents/**',
                    '**/.claude/**',
                    '**/.cursor/**',
                    '**/.junie/**',
                    '**/vendor/**',
                    '**/storage/**',
                ],
            },
            // The page is served from Laravel (:8000) while modules come from Vite
            // (:5173), so Vite must allow that cross-origin request. Limit it to
            // localhost and private LAN addresses.
            cors: {
                origin: [
                    /^https?:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+)(:\d+)?$/,
                ],
            },
        },

        // noExternal bundles all deps into the SSR output for deployment
        // environments without node_modules, but breaks Vite 8's Rolldown-based
        // module runner in dev (CJS globals like `module` aren't shimmed in the
        // ESM eval context). Omit entirely in dev so Vite resolves deps natively.
        ...(command === 'build' && { ssr: { noExternal: true } }),

        build: {
            rollupOptions: {
                output: {
                    codeSplitting: {
                        groups: [
                            // The helper every generated route uses, then the admin route list, each in a file of
                            // its own: public pages load the first without the second, and the list stays cached
                            // when AdminLayout changes. The higher priority is placed first.
                            {
                                name: 'wayfinder',
                                test: /\/resources\/js\/wayfinder\//,
                                priority: 3,
                            },
                            {
                                name: 'admin-routes',
                                test: /\/resources\/js\/routes\/admin\//,
                                priority: 2,
                            },
                            {
                                priority: 1,
                                // Off: by default a group also takes in what its modules import, so framer-motion pulled React's own
                                // core into the vendor-framer chunk, and every page (the home page too) then downloaded all of
                                // framer-motion just to get React.
                                includeDependenciesRecursively: false,
                                name(id: string) {
                                    if (
                                        id.includes('node_modules/react/') ||
                                        id.includes(
                                            'node_modules/react-dom/',
                                        ) ||
                                        id.includes('node_modules/scheduler/')
                                    ) {
                                        return 'vendor-react';
                                    }

                                    if (
                                        id.includes(
                                            'node_modules/framer-motion/',
                                        ) ||
                                        id.includes(
                                            'node_modules/motion-dom/',
                                        ) ||
                                        id.includes(
                                            'node_modules/motion-utils/',
                                        ) ||
                                        id.includes('node_modules/@motionone/')
                                    ) {
                                        return 'vendor-framer';
                                    }

                                    if (
                                        id.includes('node_modules/three/') ||
                                        id.includes(
                                            'node_modules/@react-three/',
                                        )
                                    ) {
                                        return 'vendor-three';
                                    }

                                    // The blog's rich text editor (only the blog pages use it), in layers so that no
                                    // one file is large. A layer may import only the ones above it here: a circle
                                    // between two of these files breaks the editor in the built site only.
                                    if (
                                        /node_modules\/(prosemirror-(model|transform|state)|orderedmap)\//.test(
                                            id,
                                        )
                                    ) {
                                        return 'vendor-editor-base';
                                    }

                                    if (
                                        /node_modules\/(prosemirror-view|rope-sequence|w3c-keyname)\//.test(
                                            id,
                                        )
                                    ) {
                                        return 'vendor-editor-view';
                                    }

                                    if (
                                        id.includes('node_modules/prosemirror-')
                                    ) {
                                        return 'vendor-editor-plugins';
                                    }

                                    if (
                                        /node_modules\/@tiptap\/(core|pm)\//.test(
                                            id,
                                        )
                                    ) {
                                        return 'vendor-editor-core';
                                    }

                                    if (
                                        /node_modules\/(@tiptap|linkifyjs)\//.test(
                                            id,
                                        )
                                    ) {
                                        return 'vendor-editor';
                                    }

                                    // Small libraries the editor shares with others, in a file of their own: left
                                    // in a page's file, the editor's file would import that page back (a circle).
                                    if (
                                        /node_modules\/(@floating-ui|use-sync-external-store|fast-equals)\//.test(
                                            id,
                                        )
                                    ) {
                                        return 'vendor-shared-ui';
                                    }

                                    // Only the pages that scroll-pin need it, so it stays out of the shared chunk.
                                    if (
                                        id.includes(
                                            'node_modules/gsap/ScrollTrigger',
                                        )
                                    ) {
                                        return 'gsap-scroll';
                                    }

                                    if (id.includes('node_modules/gsap/')) {
                                        return 'vendor-gsap';
                                    }

                                    // Split lenis (loaded on every page via SmoothScroll/AppLayout)
                                    // from animejs (only needed when SectionHeader renders).
                                    if (
                                        id.includes(
                                            'node_modules/@studio-freight/lenis/',
                                        )
                                    ) {
                                        return 'vendor-lenis';
                                    }

                                    if (id.includes('node_modules/animejs/')) {
                                        return 'vendor-animejs';
                                    }

                                    if (id.includes('node_modules/radix-ui/')) {
                                        return 'vendor-radix';
                                    }

                                    return null;
                                },
                            },
                        ],
                    },
                },
            },
        },

        test: {
            environment: 'jsdom',
            globals: true,
            setupFiles: ['./resources/js/test-setup.js'],
            // Without this, Vitest's default include glob also matches the
            // Playwright specs under e2e/*.spec.ts and tries to run them as
            // unit tests, failing immediately since they call test.describe()
            // outside of Playwright's runner.
            exclude: [...configDefaults.exclude, 'e2e/**'],
        },
    };
});
