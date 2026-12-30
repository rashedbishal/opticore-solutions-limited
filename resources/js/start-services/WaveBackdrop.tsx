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
        let scrolled = 0;
        const onScroll = () => {
            scrolled = performance.now();
        };
        window.addEventListener('scroll', onScroll, { passive: true });

        void import('../new-home/parts/waveBackground.js').then(
            ({ initWaveBackground }) => {
                if (!gone) {
                    // half the frames, and none while scrolling: the page stays smooth
                    stop = initWaveBackground(element, {
                        fps: 30,
                        paused: () => performance.now() - scrolled < 160,
                    }) as () => void;
                }
            },
        );

        return () => {
            gone = true;
            window.removeEventListener('scroll', onScroll);
            stop();
        };
    }, []);

    return (
        <div className="osw" aria-hidden="true">
            <canvas ref={canvas} />
        </div>
    );
}
