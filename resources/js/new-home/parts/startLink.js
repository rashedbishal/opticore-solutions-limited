import { LITE, REST } from '../shared.js';

/**
 * "Grow with us" becomes the services page. The page is loaded out of sight as soon as the button shows (an iframe,
 * same address), so pressing the button only uncovers it: the button's own shape grows to the whole screen and the page
 * is simply there. It then STAYS there: the address changes to /services without any reload (a reload would paint a blank
 * page for a moment: a blink), the page keeps telling us where it goes next so the address bar follows
 * (start-services/frame.ts), and Back takes the frame away again, to the home page underneath. With reduced motion the
 * page is opened by a normal load. The button can be dragged about like a drop of water: a press that moved it is not a
 * click. Returns a cleanup function.
 */
export function initStartLink(button) {
    // (weak phones: no second app running out of sight; the button just opens the page)
    const undo = new AbortController();
    const on = (target, type, fn) =>
        target.addEventListener(type, fn, { signal: undo.signal });
    const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
    const homeTitle = document.title;
    const homePage = document.querySelector('main');
    let downAt = null,
        leaving = false,
        preview = null,
        attached = false,
        frozen = false,
        timer = 0,
        freezeTimer = 0;

    // the button's glass exactly as it is on screen (it grows when pressed)
    function shape() {
        const r = button.getBoundingClientRect(),
            g = button.lgShape || { sx: 1, sy: 1, dx: 0, dy: 0 };

        return {
            x: r.left + r.width / 2 + g.dx,
            y: r.top + r.height / 2 + g.dy,
            w: r.width * g.sx,
            h: r.height * g.sy,
        };
    }

    // (a visitor on data saver or a slow network does not have the page loaded behind the scenes: it loads when the
    // button is pressed)
    function slowLink() {
        const c = navigator.connection;

        return !!c && (c.saveData || /^(slow-2g|2g|3g)$/.test(c.effectiveType));
    }

    // (in a quiet moment, not while the page is drawing its opening)
    function later() {
        if (window.requestIdleCallback) {
            window.requestIdleCallback(() => preload(), { timeout: 4000 });
        } else {
            preload();
        }
    }

    function preload(now = false) {
        if (preview || calm() || (LITE && !REST) || (!now && slowLink())) {
            return;
        }

        preview = document.createElement('iframe');
        preview.src = '/services';
        preview.title = 'Our services';
        preview.tabIndex = -1;
        preview.allow =
            'fullscreen; autoplay; encrypted-media; picture-in-picture'; // the galleries' videos
        preview.setAttribute('aria-hidden', 'true');
        preview.style.cssText =
            'position:fixed;inset:0;width:100%;height:100%;border:0;background:#fff;z-index:2147483000;visibility:hidden;pointer-events:none';
        document.body.appendChild(preview);
        // Once the page behind has loaded it only waits: a page that is out of sight still runs its animation frames and
        // scroll effects, every frame, on the same thread as this one. So it is put to sleep (see freeze) and woken when
        // the button is pressed.
        preview.addEventListener('load', () => {
            clearTimeout(freezeTimer);
            freezeTimer = setTimeout(freeze, 1500);
        });
    }

    // (the sleeping page's own animation frames: held back until it is woken)
    let sleeping = null;

    function freeze() {
        if (!preview || attached || leaving || frozen) {
            return;
        }

        try {
            const w = preview.contentWindow;
            const orig = w.requestAnimationFrame.bind(w);
            const cancelOrig = w.cancelAnimationFrame.bind(w);
            const held = new Map();
            let n = 0;

            // a page out of sight still runs its animation frames, so they are held back: the loops of the page (its
            // waves, its header glass, its scroll bar) stop after their next frame, and go on when it is woken
            w.requestAnimationFrame = (cb) => {
                const id = 1e9 + ++n;
                held.set(id, cb);

                return id;
            };
            w.cancelAnimationFrame = (id) => {
                if (!held.delete(id)) {
                    cancelOrig(id);
                }
            };
            sleeping = { w, orig, cancelOrig, held };
        } catch {
            // (it could not be reached: it then simply runs on, as before)
        }

        frozen = true;
    }

    function thaw() {
        if (!preview || !frozen) {
            return;
        }

        frozen = false;

        if (sleeping) {
            const { w, orig, cancelOrig, held } = sleeping;

            sleeping = null;
            w.requestAnimationFrame = orig;
            w.cancelAnimationFrame = cancelOrig;
            held.forEach((cb) => orig(cb));
        }
    }

    function attach() {
        attached = true;
        preview.getAnimations().forEach((a) => a.cancel());
        preview.style.clipPath = 'none';
        preview.style.opacity = '1';
        preview.style.pointerEvents = 'auto';
        preview.removeAttribute('aria-hidden');
        preview.removeAttribute('tabindex');
        // (the page waited with its tracking tags until it was seen: app.blade.php)
        preview.contentWindow.dispatchEvent(new Event('osl:shown'));

        if (homePage) {
            homePage.inert = true;
        }

        document.documentElement.style.overflow = 'hidden';
        window.history.pushState({ oslFrame: true }, '', '/services');

        try {
            document.title = preview.contentDocument.title || 'Our services';
        } catch {
            // (the page sets its own title as soon as it reports)
        }

        preview.contentWindow.focus();
    }

    function detach() {
        attached = false;
        leaving = false;
        frozen = false;

        if (preview) {
            preview.remove();
        }

        preview = null;

        if (homePage) {
            homePage.inert = false;
        }

        document.documentElement.style.overflow = '';
        document.title = homeTitle;
        timer = setTimeout(later, 400);
    }

    function expand() {
        const go = () => {
            if (undo.signal.aborted) {
                return;
            }

            try {
                sessionStorage.setItem('osl-instant', '1');
            } catch {
                // (the page then simply plays its arrival)
            }

            window.location.assign('/services');
        };

        if (calm() || (LITE && !REST)) {
            return go();
        }

        preload(true);
        thaw();
        const from = shape();
        const left = Math.max(from.x - from.w / 2, 0),
            top = Math.max(from.y - from.h / 2, 0),
            right = Math.max(innerWidth - (from.x + from.w / 2), 0),
            bottom = Math.max(innerHeight - (from.y + from.h / 2), 0);
        const start = `inset(${top}px ${right}px ${bottom}px ${left}px round ${from.h / 2}px)`;
        preview.style.clipPath = start;
        preview.style.visibility = 'visible';
        preview
            .animate(
                [
                    { clipPath: start, opacity: 0 },
                    { opacity: 1, offset: 0.12 },
                    {
                        clipPath: 'inset(0px 0px 0px 0px round 0px)',
                        opacity: 1,
                    },
                ],
                {
                    duration: 650,
                    easing: 'cubic-bezier(0.7, 0, 0.15, 1)',
                    fill: 'forwards',
                },
            )
            .finished.then(attach, go);
    }

    on(document, 'opticore:start-ready', () => {
        timer = setTimeout(later, 400);
    });
    // The page behind is started early, while the home page still stands at its opening (nothing else is going on
    // then), not at the moment the mosaic and the buttons arrive, when starting a whole second app made the phone
    // stutter. It is put to sleep as soon as it has loaded (see preload).
    const early = setTimeout(() => {
        const f = document.querySelector('.oc-icon')?.logoState?.f ?? 0;

        if (f < 60) {
            later();
        }
    }, 3500);
    undo.signal.addEventListener('abort', () => clearTimeout(early));
    on(button, 'pointerdown', (e) => {
        downAt = [e.clientX, e.clientY];
    });
    on(button, 'click', (e) => {
        const dragged =
            e.detail !== 0 &&
            downAt &&
            Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 8;
        downAt = null;

        if (dragged || leaving) {
            return;
        }

        leaving = true;
        expand();
    });
    // the page reports where it is (frame.ts): the address bar and the title follow it
    on(window, 'message', (e) => {
        const d = e.data;

        if (
            !attached ||
            e.origin !== location.origin ||
            !d ||
            d.osl !== 'path' ||
            typeof d.path !== 'string' ||
            !d.path.startsWith('/services')
        ) {
            return;
        }

        window.history.replaceState(window.history.state, '', d.path);

        if (d.title) {
            document.title = d.title;
        }
    });
    // Back from the services page: the frame goes, the home page is there as it was left
    on(window, 'popstate', () => {
        const there = location.pathname.startsWith('/services');

        if (attached && !there) {
            detach();
        } else if (!attached && there) {
            window.location.reload();
        } // (Forward again: the page itself)
    });
    // coming back with the Back button shows the page as it was left: start it afresh
    on(window, 'pageshow', (e) => {
        if (e.persisted) {
            // (logoScroll opens the page at the spot it was left)
            try {
                sessionStorage.setItem('osl-home-back', '1');
            } catch {
                // (the page then opens at the top)
            }

            window.location.reload();
        }
    });

    return () => {
        undo.abort();
        clearTimeout(timer);
        clearTimeout(freezeTimer);

        if (preview) {
            preview.remove();
        }
    };
}
