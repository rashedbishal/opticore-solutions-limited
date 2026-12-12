import { useEffect, useRef } from 'react';
import initWaveBackground from './waveBackground.js';

/**
 * The live wave background of the CMS, fixed behind the page (OSL demo look).
 * Falls back to the still gradient when WebGL is not available.
 */
export default function CmsBackground() {
    const canvas = useRef<HTMLCanvasElement>(null);

    useEffect(() => {
        if (!canvas.current) {
            return;
        }

        return initWaveBackground(canvas.current);
    }, []);

    return (
        <div className="cms-wave-bg" aria-hidden="true">
            <canvas ref={canvas} />
        </div>
    );
}
