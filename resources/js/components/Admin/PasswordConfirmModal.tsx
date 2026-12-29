import { router } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import useEscapeKey from '@/hooks/useEscapeKey';
import { onPasswordNeeded } from '@/lib/confirmPassword';
import CmsModal from './CmsModal';

type Pending = Parameters<typeof router.visit>;

/**
 * A sensitive action (salary, payroll, accounts, backups and so on) asks for the password again. The server answers
 * such a change with a 423 and this box takes the password on the same page; once confirmed, the very same change is
 * sent again. Nothing the person typed is lost, because the page never reloads.
 */
export default function PasswordConfirmModal() {
    const [open, setOpen] = useState(false);
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    // the last change (not a page view or a background refresh) the person made
    const last = useRef<Pending | null>(null);
    const retry = useRef<(() => void) | null>(null);

    useEffect(() => {
        // Every post, put and delete goes through router.visit, and only there are the form's own follow-ups to be
        // had (clearing the boxes, "saving" state): the change sent again must keep them.
        const visit = router.visit;
        router.visit = (href, options = {}) => {
            if (options.method && options.method !== 'get') {
                last.current = [
                    href,
                    { ...options, onBefore: undefined },
                ] as Pending;
            }

            return visit.call(router, href, options as Pending[1]);
        };
        const ask = (again: () => void) => {
            retry.current = again;
            setPassword('');
            setError('');
            setOpen(true);
        };

        onPasswordNeeded(ask);

        const offError = router.on('httpException', (event) => {
            const response = event.detail.response;
            const body = response.data as unknown;
            const wanted =
                response.status === 423 &&
                typeof body === 'object' &&
                body !== null &&
                'password_confirmation_required' in body;

            if (wanted && last.current) {
                const [href, options] = last.current;

                event.preventDefault();
                ask(() => router.visit(href, options));
            }
        });

        return () => {
            router.visit = visit;
            offError();
            onPasswordNeeded(null);
        };
    }, []);

    const close = () => {
        setOpen(false);
        setPassword('');
        retry.current = null;
    };

    useEscapeKey(close, open);

    const confirm = async () => {
        if (!password || busy) {
            return;
        }

        setBusy(true);
        setError('');

        try {
            const token = decodeURIComponent(
                document.cookie.match(/XSRF-TOKEN=([^;]+)/)?.[1] ?? '',
            );
            const response = await fetch('/screen/confirm-password', {
                method: 'POST',
                credentials: 'same-origin',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-XSRF-TOKEN': token,
                },
                body: JSON.stringify({ secret: password }),
            });

            if (response.ok) {
                const again = retry.current;
                setOpen(false);
                setPassword('');
                retry.current = null;

                again?.();
            } else if (response.status === 429) {
                setError('Too many tries. Wait a minute and try again.');
            } else {
                setError('That password is not right.');
            }
        } catch {
            setError('Could not reach the server. Try again.');
        } finally {
            setBusy(false);
        }
    };

    return (
        <CmsModal
            open={open}
            onClose={close}
            label="Confirm your password"
            className="max-w-sm"
            z="z-[300]"
        >
            <form
                onSubmit={(e) => {
                    e.preventDefault();
                    void confirm();
                }}
            >
                <h2 className="text-lg font-bold text-white">
                    Confirm it is you
                </h2>
                <p className="mt-1 text-sm text-[#3a3f55]">
                    This needs your password again. It is asked once, then not
                    again for a few minutes.
                </p>
                <input
                    type="password"
                    autoFocus
                    autoComplete="current-password"
                    aria-label="Your password"
                    placeholder="Your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="mt-4 w-full rounded-lg border border-white/10 bg-white/60 px-3 py-2 text-sm text-black"
                />
                {error && (
                    <p role="alert" className="mt-2 text-xs text-red-500">
                        {error}
                    </p>
                )}
                <div className="mt-5 flex justify-end gap-3">
                    <button
                        type="button"
                        onClick={close}
                        className="rounded-lg border border-white/20 px-4 py-2 text-sm text-zinc-300"
                    >
                        Cancel
                    </button>
                    <button
                        type="submit"
                        disabled={!password || busy}
                        className="rounded-lg border border-violet-400/30 bg-violet-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                    >
                        Confirm
                    </button>
                </div>
            </form>
        </CmsModal>
    );
}
