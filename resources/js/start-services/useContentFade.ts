/**
 * Phones only: what scrolls up into the header's room fades away there. The header
 * has nothing of its own behind it, so it is the content itself that is masked:
 * each block after the header that has reached it gets a mask that ends in clear
 * at the logo's height. Anything not under the header is left untouched.
 */
import { useEffect } from 'react';

// phones, upright or on their side; tablets and computers scroll as they are
const PHONES = '(max-width: 639px), (max-height: 500px) and (pointer: coarse)';

// how far below the header's own line the fade sits, in pixels
const LOWER = 10;

export function useContentFade() {
    useEffect(() => {
        const header = document.querySelector('.osd-top, .osl-head');

        if (!header) {
            return;
        }

        const phone = window.matchMedia(PHONES);
        const blocks = () => {
            const found: HTMLElement[] = [];

            for (
                let next = header.nextElementSibling;
                next;
                next = next.nextElementSibling
            ) {
                if (next instanceof HTMLElement) {
                    found.push(next);
                }
            }

            return found;
        };

        const update = () => {
            const edge = header.getBoundingClientRect().bottom;
            const clear = edge * 0.5 + LOWER;
            const solid = edge + LOWER;

            for (const block of blocks()) {
                const { top, bottom } = block.getBoundingClientRect();
                const under = phone.matches && top < edge - 1 && bottom > 0;

                // measured in the block's own box, since a mask moves with it
                block.style.maskImage = under
                    ? `linear-gradient(transparent ${clear - top}px, #000 ${solid - top}px)`
                    : '';
            }
        };

        update();
        window.addEventListener('scroll', update, { passive: true });
        window.addEventListener('resize', update);

        return () => {
            window.removeEventListener('scroll', update);
            window.removeEventListener('resize', update);

            for (const block of blocks()) {
                block.style.maskImage = '';
            }
        };
    }, []);
}
