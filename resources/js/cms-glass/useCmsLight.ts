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

        return () => {
            root.classList.remove('cms-glass-root');

            if (wasDark) {
                root.classList.add('dark');
            }
        };
    }, []);
}
