import type { FormEvent } from 'react';
import Modal, { ModalBody } from '@/components/UI/Modal';

/**
 * The lock screen: the CMS's glass modal over whatever screen the person was on. It cannot be dismissed;
 * the only ways out are the right PIN (or password) and signing out.
 */
export default function LockModal({
    pin,
    secret,
    error,
    processing,
    onSecret,
    onSubmit,
    onSignOut,
}: {
    /** a short numeric PIN (the screen lock) instead of a password (a sensitive action) */
    pin: boolean;
    secret: string;
    error?: string;
    processing: boolean;
    onSecret: (value: string) => void;
    onSubmit: () => void;
    onSignOut: () => void;
}) {
    const submit = (e: FormEvent) => {
        e.preventDefault();
        onSubmit();
    };

    return (
        <Modal
            open
            locked
            title={pin ? 'Screen locked' : 'Confirm it is you'}
            onClose={() => {}}
        >
            <form onSubmit={submit}>
                <ModalBody>
                    <label htmlFor="lock-secret" className="block text-sm">
                        {pin
                            ? 'Enter your PIN to carry on.'
                            : 'This is a sensitive action. Enter your password.'}
                    </label>
                    <input
                        id="lock-secret"
                        type="password"
                        inputMode={pin ? 'numeric' : undefined}
                        autoComplete={pin ? 'off' : 'current-password'}
                        autoFocus
                        value={secret}
                        onChange={(e) => onSecret(e.target.value)}
                        className="w-full px-4 text-lg"
                    />
                    {error && (
                        <p className="text-xs text-red-500" role="alert">
                            {error}
                        </p>
                    )}
                    <div className="flex flex-col gap-2 sm:flex-row-reverse">
                        <button
                            type="submit"
                            disabled={processing || secret === ''}
                            className="rounded-full px-6 py-2.5 text-sm font-semibold"
                        >
                            Continue
                        </button>
                        <button
                            type="button"
                            onClick={onSignOut}
                            className="rounded-full px-6 py-2.5 text-sm"
                        >
                            Sign out
                        </button>
                    </div>
                </ModalBody>
            </form>
        </Modal>
    );
}
