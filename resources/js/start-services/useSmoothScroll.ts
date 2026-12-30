/**
 * Lenis smooth wheel scrolling for the public pages. Touch keeps the phone's own
 * scrolling, which is already smooth and cheaper. Anything that scrolls by itself
 * (dialogs, lists) is marked data-lenis-prevent so the wheel stays with it.
 */
import { useEffect } from 'react';

export function useSmoothScroll() {
    useEffect(() => {
        let destroy = () => {};
        let gone = false;

        void import('@studio-freight/lenis').then(({ default: Lenis }) => {
            if (gone) {
                return;
            }

            // lerp, not a fixed duration: it follows the wheel closely instead of trailing behind it
            const lenis = new Lenis({ lerp: 0.14 });
            let frame = requestAnimationFrame(function raf(time) {
                lenis.raf(time);
                frame = requestAnimationFrame(raf);
            });

            destroy = () => {
                cancelAnimationFrame(frame);
                lenis.destroy();
            };
        });

        return () => {
            gone = true;
            destroy();
        };
    }, []);
}
