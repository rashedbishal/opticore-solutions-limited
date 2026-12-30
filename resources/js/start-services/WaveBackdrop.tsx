/**
 * The home page's silk-wave background behind the services and company pages.
 * Computers with a mouse get the live waves (the same WebGL code as the home page, loaded only then); phones, tablets
 * and anyone who asked for reduced motion get a still picture of the same waves, which costs no GPU and no battery.
 */
import { useEffect, useRef } from 'react';
import './wave-backdrop.css';

const LIVE =
    '(min-width: 1024px) and (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)';

export function WaveBackdrop() {
    const canvas = useRef<HTMLCanvasElement>(null);

    useEffect(() => {
        const element = canvas.current;

        if (!element || !window.matchMedia(LIVE).matches) {
            return;
        }

        let stop = () => {};
        let gone = false;
        void import('../new-home/parts/waveBackground.js').then(
            ({ initWaveBackground }) => {
                if (!gone) {
                    // half the frames: they drift slowly, and keep drifting while the page scrolls
                    stop = initWaveBackground(element, {
                        fps: 30,
                    }) as () => void;
                }
            },
        );

        return () => {
            gone = true;
            stop();
        };
    }, []);

    return (
        <div className="osw" aria-hidden="true">
            <canvas ref={canvas} />
        </div>
    );
}
