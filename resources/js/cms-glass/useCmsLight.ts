import { useEffect } from 'react';

/**
 * The CMS has one look (light glass). While a CMS screen is open the dark class is taken off the
 * page, and it is put back when leaving so the public website keeps the visitor's own choice.
 */
export default function useCmsLight() {
    useEffect(() => {
        const root = document.documentElement;
        const wasDark = root.classList.contains('dark');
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

            if (wasDark) {
                root.classList.add('dark');
            }
        };
    }, []);
}
