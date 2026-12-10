import { router, usePage } from '@inertiajs/react';
import { useEffect } from 'react';

/** Locks the screen after the idle time the person chose. */
export default function IdleLock() {
    const minutes = Number(usePage().props.screenLockMinutes ?? 0);

    useEffect(() => {
        if (!minutes) {
            return;
        }

        let timer = 0;
        const restart = () => {
            window.clearTimeout(timer);
            timer = window.setTimeout(
                () => router.post('/screen/lock'),
                minutes * 60_000,
            );
        };
        const events = ['pointerdown', 'pointermove', 'keydown', 'scroll'];

        events.forEach((name) =>
            window.addEventListener(name, restart, { passive: true }),
        );
        restart();

        return () => {
            window.clearTimeout(timer);
            events.forEach((name) => window.removeEventListener(name, restart));
        };
    }, [minutes]);

    return null;
}
