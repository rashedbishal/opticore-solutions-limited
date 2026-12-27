import { router, usePage } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import LockModal from '@/components/Security/LockModal';

const csrf = () =>
    document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')
        ?.content ?? '';

const post = (url: string, body: unknown = {}) =>
    fetch(url, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            'X-CSRF-TOKEN': csrf(),
            'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify(body),
    });

/**
 * Locks the screen after the idle time the person chose. The lock is the CMS's glass modal over the screen
 * they were on (the server keeps the session locked too, so nothing else works until the PIN is right).
 */
export default function IdleLock() {
    const props = usePage().props;
    const minutes = Number(props.screenLockMinutes ?? 0);
    // locked by the idle timer on this page, or already locked when the page was loaded (a reload, a new tab)
    const serverLocked = Boolean(props.screenLocked);
    const [lockedHere, setLockedHere] = useState(false);
    const [unlockedHere, setUnlockedHere] = useState(false);
    const locked = lockedHere || (serverLocked && !unlockedHere);
    const [secret, setSecret] = useState('');
    const [error, setError] = useState<string>();
    const [processing, setProcessing] = useState(false);

    useEffect(() => {
        if (!minutes || locked) {
            return;
        }

        let timer = 0;
        const restart = () => {
            window.clearTimeout(timer);
            timer = window.setTimeout(async () => {
                try {
                    const r = await post('/screen/lock');
                    const data = (await r.json()) as { locked?: boolean };

                    if (data.locked) {
                        setSecret('');
                        setError(undefined);
                        setUnlockedHere(false);
                        setLockedHere(true);
                    }
                } catch {
                    // no connection: the next request will be sent to the lock screen by the server
                }
            }, minutes * 60_000);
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
    }, [minutes, locked]);

    // the Lock button of the staff portal locks the screen at once
    useEffect(() => {
        const lockNow = async () => {
            try {
                const r = await post('/screen/lock');
                const data = (await r.json()) as { locked?: boolean };

                if (data.locked) {
                    setSecret('');
                    setError(undefined);
                    setUnlockedHere(false);
                    setLockedHere(true);
                }
            } catch {
                // no connection: the next request will be sent to the lock screen by the server
            }
        };

        window.addEventListener('opticore:lock-screen', lockNow);

        return () =>
            window.removeEventListener('opticore:lock-screen', lockNow);
    }, []);

    useEffect(() => {
        // once the server says the screen is open again, a later lock from a reload shows normally
        if (!serverLocked) {
            setUnlockedHere(false);
        }
    }, [serverLocked]);

    const unlock = async () => {
        setProcessing(true);
        setError(undefined);

        try {
            const r = await post('/screen/unlock', { secret });
            const data = (await r.json()) as {
                unlocked?: boolean;
                redirect?: string;
                errors?: { secret?: string[] };
            };

            if (r.ok && data.unlocked) {
                setLockedHere(false);
                setUnlockedHere(true);
                setSecret('');
                router.reload({ only: ['screenLocked'] });
            } else if (data.redirect) {
                window.location.href = data.redirect;
            } else {
                setError(data.errors?.secret?.[0] ?? 'That PIN is not right.');
                setSecret('');
            }
        } catch {
            setError('Could not reach the server. Try again.');
        } finally {
            setProcessing(false);
        }
    };

    return (
        <LockModal
            open={locked}
            pin
            secret={secret}
            error={error}
            processing={processing}
            onSecret={setSecret}
            onSubmit={unlock}
            onSignOut={() => router.post('/staff/logout')}
        />
    );
}
