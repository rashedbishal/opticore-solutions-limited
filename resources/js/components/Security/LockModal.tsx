import type { FormEvent } from 'react';
import { AnimatePresence, m as motion } from 'framer-motion';

/**
 * The lock screen: a glass modal in the CMS's own style, over whatever screen the person was on. It cannot be
 * dismissed; the only ways out are the right PIN (or password) and signing out. It is built like the CMS's other
 * dialogs (inside the page, not moved to the document body) so the same glass applies to it.
 */
export default function LockModal({
    open = true,
    pin,
    secret,
    error,
    processing,
    onSecret,
    onSubmit,
    onSignOut,
}: {
    /** false plays the way out (the modal stays mounted until it has gone) */
    open?: boolean;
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
        <AnimatePresence>
            {open && (
                <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
                    {/* the page behind stays visible, dimmed and blurred */}
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{
                            opacity: [0.99, 0.99, 0],
                            transition: {
                                duration: 0.95,
                                times: [0, 0.45, 1],
                                ease: ['linear', 'easeInOut'],
                            },
                        }}
                        aria-hidden
                        className="fixed inset-0"
                        style={{
                            background: 'rgba(20, 24, 52, 0.38)',
                            backdropFilter: 'blur(14px) saturate(1.1)',
                            WebkitBackdropFilter: 'blur(14px) saturate(1.1)',
                        }}
                    />
                    <motion.form
                        onSubmit={submit}
                        role="dialog"
                        aria-modal="true"
                        aria-label={pin ? 'Screen locked' : 'Confirm it is you'}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{
                            opacity: [0.99, 0.99, 0],
                            transition: {
                                duration: 0.95,
                                times: [0, 0.45, 1],
                                ease: ['linear', 'easeInOut'],
                            },
                        }}
                        className="relative w-full max-w-sm space-y-4 rounded-2xl border border-violet-500/20 bg-[#060c1a] p-6 shadow-2xl"
                    >
                        <h2 className="text-xl font-bold text-white">
                            {pin ? 'Screen locked' : 'Confirm it is you'}
                        </h2>
                        <label
                            htmlFor="lock-secret"
                            className="block text-sm text-zinc-300"
                        >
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
                            <p className="text-xs text-red-400" role="alert">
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
                    </motion.form>
                </div>
            )}
        </AnimatePresence>
    );
}
