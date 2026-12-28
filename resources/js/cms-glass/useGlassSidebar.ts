import { router } from '@inertiajs/react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import useEscapeKey from '@/hooks/useEscapeKey';
import { morphPanel } from './morphPanel';

/**
 * The side panel of a glass shell (the CMS and the staff portal): open or closed, remembered on laptops under
 * `storageKey`, lying over the page on phones and tablets. It wells out of its menu button and folds back into it
 * (`morphPanel`), the page makes room on the same timing, a phone's panel folds as soon as a page is chosen, Escape
 * closes it over the page, and the keyboard returns to the menu button.
 *
 * Put `sidebarRef` on the panel, `menuBtnRef` on the menu button and `mainRef` on the part that makes room
 * (`lg:pl-64` while `sidebarVisible`, with a padding transition).
 */
export default function useGlassSidebar(storageKey: string, hidden = false) {
    const [sidebarOpen, setSidebarOpen] = useState(() => {
        if (window.innerWidth < 1024) {
            return false;
        }

        const stored = localStorage.getItem(storageKey);

        return stored === null ? true : stored === 'open';
    });

    // a tablet turned upright: the menu that stood beside the page would now lie over it
    useEffect(() => {
        const wide = window.matchMedia('(min-width: 1024px)');
        const onChange = () =>
            setSidebarOpen(
                wide.matches && localStorage.getItem(storageKey) !== 'closed',
            );

        wide.addEventListener('change', onChange);

        return () => wide.removeEventListener('change', onChange);
    }, [storageKey]);

    const sidebarVisible = sidebarOpen && !hidden;

    const sidebarRef = useRef<HTMLDivElement>(null);
    const menuBtnRef = useRef<HTMLButtonElement>(null);
    const sidebarMorphing = useRef(false);
    // on the way out the page takes the room back at once, so its button comes to meet the glass. It is set on the
    // element itself, not through React, so the glass moves in the same frame as the press.
    const mainRef = useRef<HTMLDivElement>(null);
    const openSeen = useRef(sidebarVisible);

    const commitSidebar = () => {
        setSidebarOpen((prev) => {
            const next = !prev;

            if (window.innerWidth >= 1024) {
                localStorage.setItem(storageKey, next ? 'open' : 'closed');
            }

            return next;
        });
    };

    // the sidebar folds back into its button, then is taken off the screen
    const toggleSidebar = () => {
        const panel = sidebarRef.current;
        const btn = menuBtnRef.current;

        if (sidebarMorphing.current) {
            return;
        }

        const fold =
            sidebarVisible && panel && btn
                ? morphPanel(panel, btn, 'close')
                : null;

        // on a phone or tablet the menu lies over the page: closed, the keyboard is back at its button
        const returnFocus = () => {
            if (sidebarVisible && window.innerWidth < 1024) {
                menuBtnRef.current?.focus({ preventScroll: true });
            }
        };

        if (!fold) {
            commitSidebar();
            returnFocus();

            return;
        }

        sidebarMorphing.current = true;
        const main = mainRef.current;
        main?.style.setProperty('padding-left', '0px');
        void fold.finished.then(() => {
            commitSidebar();
            returnFocus();
            window.setTimeout(() => {
                fold.cancel();
                main?.style.removeProperty('padding-left');
                sidebarMorphing.current = false;
            }, 60);
        });
    };

    // where the sidebar's button last was: when a page takes the button away (the sections page has none) the
    // sidebar still folds into that place
    const lastMenuRect = useRef<DOMRect | null>(null);
    const wasVisible = useRef(sidebarVisible);

    // Where the button sits while the sidebar is away (the page has not yet made room for it). A sidebar that goes away
    // by itself, on a page without the button, folds into this place; a pressed button is followed where it moves.
    const closedMenuRect = useRef<DOMRect | null>(null);
    const rectSeenVisible = useRef(sidebarVisible);

    useLayoutEffect(() => {
        const btn = menuBtnRef.current;

        if (btn) {
            const r = btn.getBoundingClientRect();
            lastMenuRect.current = r;
            const justOpened = sidebarVisible && !rectSeenVisible.current;

            if (!sidebarVisible || justOpened) {
                // the layout has not moved yet in the frame the sidebar opens
                closedMenuRect.current = r;
            } else if (!closedMenuRect.current && window.innerWidth >= 1024) {
                // the page loaded with the sidebar already open: the button is one sidebar width further right
                closedMenuRect.current = new DOMRect(
                    r.left - 256,
                    r.top,
                    r.width,
                    r.height,
                );
            }
        }

        rectSeenVisible.current = sidebarVisible;
    });

    // the sidebar goes away by itself (back to the sections page): it keeps showing while it folds
    useLayoutEffect(() => {
        const was = wasVisible.current;
        wasVisible.current = sidebarVisible;

        const panel = sidebarRef.current;
        const rect = closedMenuRect.current ?? lastMenuRect.current;

        if (
            was &&
            !sidebarVisible &&
            !sidebarMorphing.current &&
            panel &&
            rect
        ) {
            const fold = morphPanel(panel, rect, 'close');

            // ended: the panel is let go (it is already off the screen by its own classes)
            void fold?.finished.then(() => {
                window.setTimeout(() => fold.cancel(), 60);
            });
        }
    }, [sidebarVisible]);

    // the sidebar opens out of the button (only on a change: React may run this twice for one showing)
    useLayoutEffect(() => {
        const was = openSeen.current;
        openSeen.current = sidebarVisible;
        const panel = sidebarRef.current;
        const btn = menuBtnRef.current;

        if (!was && sidebarVisible && panel && btn) {
            morphPanel(panel, btn, 'open');
        }
    }, [sidebarVisible]);

    // over the page (phone, tablet) the menu closes with Escape, unless a panel or dialog on top of it is open
    useEscapeKey(() => {
        if (
            window.innerWidth < 1024 &&
            // (a dialog kept in the page while hidden, like the staff call window, does not count)
            !document.querySelector('[role="dialog"]:not([hidden])')
        ) {
            toggleSidebar();
        }
    }, sidebarVisible);

    // on phones the menu lies over the page: it folds as soon as a page is chosen, so the page part shows it is loading
    useEffect(() => {
        const offStart = router.on('start', (event) => {
            const { visit } = event.detail;

            if (
                window.innerWidth < 1024 &&
                visit.showProgress &&
                visit.url.pathname !== window.location.pathname
            ) {
                setSidebarOpen(false);
            }
        });
        const offNavigate = router.on('navigate', () => {
            if (window.innerWidth < 1024) {
                setSidebarOpen(false);
            }
        });

        return () => {
            offStart();
            offNavigate();
        };
    }, []);

    return { sidebarVisible, sidebarRef, menuBtnRef, mainRef, toggleSidebar };
}
