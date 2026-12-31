import { useLayoutEffect } from 'react';

/**
 * The CMS has one look (light glass). While a CMS screen is open the dark class is taken off the
 * page, and it is put back when leaving so the public website keeps the visitor's own choice.
 */
export default function useCmsLight() {
    // before the first paint, and before the glass engine (a passive effect) reads the page's colours: otherwise a
    // visitor with a dark system saw, and the glass copied, dark cards for a moment
    useLayoutEffect(() => {
        const root = document.documentElement;
        root.classList.remove('dark');
        root.classList.add('cms-glass-root');

        // the soft light under the pointer on glass buttons (the demo's --mx / --my)
        const move = (e: PointerEvent) => {
            const el = (e.target as HTMLElement | null)?.closest?.(
                'button, a, [role="button"]',
            ) as HTMLElement | null;

            if (el) {
                const r = el.getBoundingClientRect();
                el.style.setProperty(
                    '--mx',
                    `${((e.clientX - r.left) / Math.max(r.width, 1)) * 100}%`,
                );
                el.style.setProperty(
                    '--my',
                    `${((e.clientY - r.top) / Math.max(r.height, 1)) * 100}%`,
                );
            }
        };
        document.addEventListener('pointermove', move, { passive: true });

        return () => {
            document.removeEventListener('pointermove', move);
            root.classList.remove('cms-glass-root');

            // the server does not set the class on CMS pages, so go back by the visitor's own choice
            const stored = localStorage.getItem('preferred-theme');

            if (
                stored === 'dark' ||
                (!stored &&
                    window.matchMedia?.('(prefers-color-scheme: dark)').matches)
            ) {
                root.classList.add('dark');
            }
        };
    }, []);
}
