import '../../css/cms-glass.css';
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import GlassEngine from './GlassEngine';
import initWaveBackground from './waveBackground.js';

/**
 * The live wave background of the CMS, fixed behind the page. When WebGL works, the same context also
 * draws every glass element (buttons, fields, cards, bars) with the demo's lens. If it does not, it
 * falls back to the plain wave canvas and the CSS glass. A second, transparent canvas above the page
 * draws the edges and light of modals, whose bodies blur the page in CSS.
 */
export default function CmsBackground({
    scoped = false,
}: {
    scoped?: boolean;
}) {
    const canvas = useRef<HTMLCanvasElement>(null);
    const overlay = useRef<HTMLCanvasElement>(null);
    // false while rendering on the server, true in the browser
    const mounted = useSyncExternalStore(
        () => () => {},
        () => true,
        () => false,
    );

    useEffect(() => {
        const el = canvas.current;

        if (!el) {
            return;
        }

        // scoped: only the page content around this background becomes glass (the website header and footer stay as they are)
        const root = scoped
            ? (el.closest('.cms-glass') as HTMLElement | null)
            : null;
        const engine = GlassEngine.create(el, false, root ?? document.body);

        if (engine) {
            engine.start();

            return () => engine.destroy();
        }

        // WebGL could not start the shared layer: a fresh canvas for the plain waves
        const fresh = el.cloneNode() as HTMLCanvasElement;
        el.replaceWith(fresh);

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
                <canvas ref={canvas} />
            </div>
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
