import type { SharedPageProps } from '@/types';
import type { PropsWithChildren } from 'react';
import { usePage } from '@inertiajs/react';
import { LazyMotion } from 'framer-motion';
import { Fragment, lazy, Suspense, useEffect, useRef, useState } from 'react';
import Footer from '@/components/Layout/Footer';
import Navbar from '@/components/Layout/Navbar';
import SmoothScroll from '@/components/Layout/SmoothScroll';

const ChatWidget = lazy(() => import('@/components/UI/ChatWidget'));
const SupportWidget = lazy(() => import('@/components/chat/SupportWidget'));

// Loaded via a dynamic import (framer-motion's documented code-splitting
// pattern for LazyMotion) instead of a static `import { domAnimation }`, so
// resolving this feature set no longer sits in the synchronous module graph
// that has to finish evaluating before the app can hydrate.
const loadFramerFeatures = () =>
    import('framer-motion').then((mod) => mod.domAnimation);

// These routes render through AppLayout (no page-level `.layout` override)
// but have no scroll choreography that benefits from Lenis smoothing —
// skipping the mount here avoids its dynamic import + idle-triggered rAF
// loop on pages where it does nothing but cost bytes and main-thread time.
// Admin/* and Offer/Show already bypass AppLayout entirely via their own
// `.layout`, so they never reach this check.
const SMOOTH_SCROLL_EXCLUDED_PREFIXES = ['/dashboard', '/profile', '/checkout'];

/**
 * The website's frame (header, footer, background) with the AI and support chat widgets. `bare` leaves the frame out
 * and keeps the widgets: the client portal draws its own shell (`ClientShell`) inside it.
 */
export default function AppLayout({
    children,
    bare = false,
}: PropsWithChildren<{ bare?: boolean }>) {
    const { url } = usePage<SharedPageProps>();
    const smoothScrollEnabled =
        !bare &&
        !SMOOTH_SCROLL_EXCLUDED_PREFIXES.some(
            (prefix) => url === prefix || url.startsWith(`${prefix}/`),
        );
    const [openWidget, setOpenWidget] = useState<'ai' | 'support' | null>(null);
    const [widgetsMounted, setWidgetsMounted] = useState(false);
    const mainRef = useRef<HTMLElement>(null);
    const isFirstRender = useRef(true);

    useEffect(() => {
        // Previously this was done by putting `key={url}` on <main>, which
        // forced React to unmount and remount the *entire* page subtree on
        // every Inertia navigation just to retrigger this fade — resetting
        // every page component's state/effects each time, even navigating
        // between two instances of the same page type (e.g. Blog A -> Blog
        // B). Restarting the CSS animation directly gets the same visual
        // replay without paying that remount cost.
        if (isFirstRender.current) {
            // Skip on mount: the server-rendered markup already carries the
            // `page-enter` class, so the fade already plays once on initial
            // load without any JS involvement here — restarting it again
            // post-hydration would double it up.
            isFirstRender.current = false;

            return;
        }

        const el = mainRef.current;

        if (!el) {
            return;
        }

        el.classList.remove('page-enter');
        // Force a reflow so the browser "forgets" the animation already
        // ran before the class is re-added — without this, re-adding the
        // same class on the same frame is a no-op and the animation won't
        // replay.
        void el.offsetWidth;
        el.classList.add('page-enter');
    }, [url]);

    useEffect(() => {
        // Defer widget mounting until after first user interaction so their
        // Reverb subscriptions and polling don't block the initial render.
        const mount = () => setWidgetsMounted(true);
        window.addEventListener('mousemove', mount, { once: true });
        window.addEventListener('touchstart', mount, {
            once: true,
            passive: true,
        });
        window.addEventListener('keydown', mount, { once: true });
        // Fallback: mount after 4 s even without interaction.
        const t = setTimeout(mount, 4000);

        return () => {
            window.removeEventListener('mousemove', mount);
            window.removeEventListener('touchstart', mount);
            window.removeEventListener('keydown', mount);
            clearTimeout(t);
        };
    }, []);

    useEffect(() => {
        const handler = () => {
            setWidgetsMounted(true);
            setOpenWidget((current) =>
                current === 'support' ? current : 'support',
            );
        };
        window.addEventListener('open-support-chat', handler);

        return () => window.removeEventListener('open-support-chat', handler);
    }, []);

    // Renders as a plain Fragment (no Lenis mount, no LenisContext value
    // other than the default `null`) on routes where smooth scrolling is
    // excluded — `useLenis()` consumers already null-guard (e.g. Modal.tsx's
    // `lenis?.stop()`), so this is behaviorally identical to "Lenis hasn't
    // started yet", a state every consumer already handles.
    const ScrollWrapper = smoothScrollEnabled ? SmoothScroll : Fragment;

    return (
        <LazyMotion features={loadFramerFeatures}>
            <ScrollWrapper>
                {/* Global Wrapper restored to original styling to debug render crash */}
                {bare ? (
                    children
                ) : (
                    <div className="app-shell bg-grain site-typography">
                        {/* Background effects */}
                        <div className="pointer-events-none absolute inset-0 z-5 overflow-hidden">
                            <div className="absolute inset-x-0 top-0 h-[800px] bg-linear-to-b from-violet-500/[0.35] via-cyan-400/[0.18] to-transparent blur-3xl dark:from-violet-500/10 dark:via-cyan-400/5" />
                            <div className="absolute top-[12%] right-[-12rem] h-[700px] w-[700px] bg-radial from-cyan-400/35 to-transparent blur-2xl dark:from-cyan-400/12" />
                            <div className="absolute top-[35%] left-[-10rem] h-[700px] w-[700px] bg-radial from-violet-500/30 to-transparent blur-2xl dark:from-violet-500/12" />
                            <div className="absolute top-[60%] right-[-8rem] h-[600px] w-[600px] bg-radial from-fuchsia-400/30 to-transparent blur-2xl dark:from-fuchsia-500/8" />
                            <div className="absolute right-[20%] bottom-[5%] h-[600px] w-[600px] bg-radial from-cyan-300/25 to-transparent blur-2xl dark:from-fuchsia-500/10" />
                        </div>

                        <Navbar />

                        <main
                            ref={mainRef}
                            className="page-enter relative z-20"
                        >
                            {children}
                        </main>

                        <Footer />
                    </div>
                )}
                {widgetsMounted && (
                    // `contents` keeps this div out of the box model (no layout
                    // impact) — it exists purely so the site-typography font
                    // variables inherit into the widgets, which render as
                    // siblings of .app-shell rather than inside it.
                    <div className="site-typography contents">
                        <Suspense fallback={null}>
                            <ChatWidget
                                isOpen={openWidget === 'ai'}
                                onOpenChange={(open) =>
                                    setOpenWidget(open ? 'ai' : null)
                                }
                            />
                        </Suspense>
                        <Suspense fallback={null}>
                            <SupportWidget
                                isOpen={openWidget === 'support'}
                                onOpenChange={(open) =>
                                    setOpenWidget(open ? 'support' : null)
                                }
                            />
                        </Suspense>
                    </div>
                )}
            </ScrollWrapper>
        </LazyMotion>
    );
}
