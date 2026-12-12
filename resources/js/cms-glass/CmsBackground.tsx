import { useEffect, useRef } from 'react';
import GlassEngine from './GlassEngine';
import initWaveBackground from './waveBackground.js';

/**
 * The live wave background of the CMS, fixed behind the page. When WebGL works, the same context also
 * draws every glass element (buttons, fields, cards, bars) with the demo's lens. If it does not, it
 * falls back to the plain wave canvas and the CSS glass.
 */
export default function CmsBackground() {
    const canvas = useRef<HTMLCanvasElement>(null);

    useEffect(() => {
        const el = canvas.current;

        if (!el) {
            return;
        }

        const engine = GlassEngine.create(el);

        if (engine) {
            engine.start();

            return () => engine.destroy();
        }

        // WebGL could not start the shared layer: a fresh canvas for the plain waves
        const fresh = el.cloneNode() as HTMLCanvasElement;
        el.replaceWith(fresh);

        return initWaveBackground(fresh);
    }, []);

    return (
        <div className="cms-wave-bg" aria-hidden="true">
            <canvas ref={canvas} />
        </div>
    );
}
