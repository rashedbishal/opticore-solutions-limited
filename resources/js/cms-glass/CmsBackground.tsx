import '../../css/cms-glass.css';
import { router } from '@inertiajs/react';
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import GlassEngine from './GlassEngine';
import initWaveBackground from './waveBackground.js';

/**
 * The lens a pressed checkbox becomes. Two gradients (one across, one down; the picture is pushed one way at the
 * left/top edge and the other way at the right/bottom edge, harder toward the rim) form a displacement map, so
 * what lies behind the box is magnified in the middle and bent at its rim, whatever the size of the element that
 * uses it. Chrome applies it behind the element (backdrop-filter: url(#cms-lens)); other browsers keep the
 * plain clear glass.
 */
const lensGradient = (across: boolean) =>
    `data:image/svg+xml;utf8,${encodeURIComponent(
        `<svg xmlns='http://www.w3.org/2000/svg' width='100' height='100' preserveAspectRatio='none'><defs><linearGradient id='g' x1='0' y1='0' x2='${across ? 1 : 0}' y2='${across ? 0 : 1}'><stop offset='0' stop-color='rgb(255,0,0)'/><stop offset='0.12' stop-color='rgb(217,0,0)'/><stop offset='0.5' stop-color='rgb(128,0,0)'/><stop offset='0.88' stop-color='rgb(38,0,0)'/><stop offset='1' stop-color='rgb(0,0,0)'/></linearGradient></defs><rect width='100' height='100' fill='url(#g)'/></svg>`,
    )}`;

function LensDefs() {
    return (
        <svg
            width="0"
            height="0"
            aria-hidden="true"
            style={{ position: 'fixed', pointerEvents: 'none' }}
        >
            <filter
                id="cms-lens"
                x="0"
                y="0"
                width="1"
                height="1"
                primitiveUnits="objectBoundingBox"
                colorInterpolationFilters="sRGB"
            >
                <feImage
                    href={lensGradient(true)}
                    x="0"
                    y="0"
                    width="1"
                    height="1"
                    preserveAspectRatio="none"
                    result="mx"
                />
                <feImage
                    href={lensGradient(false)}
                    x="0"
                    y="0"
                    width="1"
                    height="1"
                    preserveAspectRatio="none"
                    result="my"
                />
                <feColorMatrix
                    in="my"
                    type="matrix"
                    values="0 0 0 0 0  1 0 0 0 0  0 0 0 0 0  0 0 0 0 1"
                    result="myg"
                />
                <feComposite
                    in="mx"
                    in2="myg"
                    operator="arithmetic"
                    k1="0"
                    k2="1"
                    k3="1"
                    k4="0"
                    result="map"
                />
                <feDisplacementMap
                    in="SourceGraphic"
                    in2="map"
                    scale="0.2"
                    xChannelSelector="R"
                    yChannelSelector="G"
                />
            </filter>
        </svg>
    );
}

export default function CmsBackground({
    scoped = false,
}: {
    scoped?: boolean;
}) {
    const canvas = useRef<HTMLCanvasElement>(null);
    const waves = useRef<HTMLCanvasElement>(null);
    const overlay = useRef<HTMLCanvasElement>(null);
    // false while rendering on the server, true in the browser
    const mounted = useSyncExternalStore(
        () => () => {},
        () => true,
        () => false,
    );

    useEffect(() => {
        const el = canvas.current;
        const back = waves.current;

        if (!el || !back) {
            return;
        }

        // scoped: only the page content around this background becomes glass (the website header and footer stay as they are)
        const root = scoped
            ? (el.closest('.cms-glass') as HTMLElement | null)
            : null;
        const engine = GlassEngine.create(
            el,
            false,
            root ?? document.body,
            back,
        );

        if (engine) {
            engine.start();

            // A page switch: the lenses must not show the old page's text (or the new cards' own) while the new
            // page is being read (see GlassEngine.holdScene / pageSwitched).
            // (the whole address, query included: turning the page of a table or changing a filter replaces the rows too;
            // a refresh of the same address, such as a poll, does not hold anything)
            let address = window.location.pathname + window.location.search;
            const offStart = router.on('start', (event) => {
                const { pathname, search } = event.detail.visit.url;

                if (pathname + search !== address) {
                    engine.holdScene();
                }
            });
            const offNavigate = router.on('navigate', (event) => {
                const next = event.detail.page.url;

                if (next !== address) {
                    address = next;
                    engine.pageSwitched();
                }
            });

            // A section folding open or shut (components/UI/Fold): what follows slides over its fields meanwhile, and
            // would show their words through its glass.
            const onFold = () => engine.holdScene(700);
            window.addEventListener('ui:fold', onFold);

            return () => {
                window.removeEventListener('ui:fold', onFold);
                offStart();
                offNavigate();
                engine.destroy();
            };
        }

        // WebGL could not start the shared layer: a fresh canvas for the plain waves
        const fresh = back.cloneNode() as HTMLCanvasElement;
        back.replaceWith(fresh);

        return initWaveBackground(fresh);
    }, [scoped]);

    useEffect(() => {
        if (scoped || !mounted || !overlay.current) {
            return;
        }

        const top = GlassEngine.create(overlay.current, true);
        top?.start();

        return () => top?.destroy();
    }, [mounted, scoped]);

    return (
        <>
            <div className="cms-wave-bg" aria-hidden="true">
                <canvas ref={waves} />
            </div>
            {/* the glass itself: it lies on the page, so it scrolls together with the text on it */}
            <div className="cms-glass-layer" aria-hidden="true">
                <canvas ref={canvas} />
            </div>
            {mounted && createPortal(<LensDefs />, document.body)}
            {mounted &&
                !scoped &&
                createPortal(
                    <canvas
                        ref={overlay}
                        className="cms-glass-overlay"
                        aria-hidden="true"
                    />,
                    document.body,
                )}
        </>
    );
}
