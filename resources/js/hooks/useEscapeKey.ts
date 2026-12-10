import { useEffect } from 'react';

/** Calls `onEscape` when the Escape key is pressed, while `active` is true. */
export default function useEscapeKey(onEscape: () => void, active = true) {
    useEffect(() => {
        if (!active) {
            return;
        }

        const handle = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                onEscape();
            }
        };

        window.addEventListener('keydown', handle);

        return () => window.removeEventListener('keydown', handle);
    }, [onEscape, active]);
}
