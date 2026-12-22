import type { FormEvent } from 'react';
import { AnimatePresence, m as motion } from 'framer-motion';
import { ArrowRight, Loader2, LogOut } from 'lucide-react';
import {
    MODAL_BACKDROP_STYLE,
    MODAL_ENTER,
    MODAL_EXIT,
} from '@/components/Admin/cmsModalMotion';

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
                        animate={{ opacity: 1, transition: MODAL_ENTER }}
                        exit={MODAL_EXIT}
                        aria-hidden
                        className="fixed inset-0"
                        style={MODAL_BACKDROP_STYLE}
                    />
                    <motion.form
                        onSubmit={submit}
                        role="dialog"
                        aria-modal="true"
                        aria-label={pin ? 'Screen locked' : 'Confirm it is you'}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1, transition: MODAL_ENTER }}
                        exit={MODAL_EXIT}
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
                        <div className="flex items-center justify-end gap-3">
                            <button
                                type="button"
                                data-icon
                                aria-label="Sign out"
                                title="Sign out"
                                onClick={onSignOut}
                                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full px-0 py-0"
                            >
                                <LogOut className="h-5 w-5" />
                            </button>
                            <button
                                type="submit"
                                data-icon
                                aria-label="Continue"
                                title="Continue"
                                disabled={processing || secret === ''}
                                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-violet-600 to-cyan-500 px-0 py-0 text-white disabled:opacity-50"
                            >
                                {processing ? (
                                    <Loader2 className="h-5 w-5 animate-spin" />
                                ) : (
                                    <ArrowRight className="h-5 w-5" />
                                )}
                            </button>
                        </div>
                    </motion.form>
                </div>
            )}
        </AnimatePresence>
    );
}
