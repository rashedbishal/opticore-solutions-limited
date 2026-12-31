import type { ReactNode } from 'react';
import { AnimatePresence, m as motion } from 'framer-motion';
import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import useDialogKeys from '@/hooks/useDialogKeys';
import {
    MODAL_BACKDROP_STYLE,
    MODAL_BACKDROP_STYLE_NESTED,
    MODAL_ENTER,
    MODAL_EXIT,
} from './cmsModalMotion';

interface FrameProps {
    onClose: () => void;
    /** the accessible name of the dialog */
    label: string;
    /** the width of the pane (a Tailwind max-w class) */
    className?: string;
    /** the stacking class (a confirmation that opens over another modal sits higher) */
    z?: string;
    children: ReactNode;
}

/**
 * A form modal for the CMS, built like the screen lock: the same dimmed and blurred backdrop, the same way in and
 * out, the same glass pane. Clicking the backdrop or pressing Escape closes it.
 */
export default function CmsModal({
    open,
    ...frame
}: FrameProps & { open: boolean }) {
    return (
        <AnimatePresence>
            {open && <CmsModalFrame {...frame} />}
        </AnimatePresence>
    );
}

/**
 * The modal itself, without its own AnimatePresence: for a modal component that its parent mounts only while it is
 * open, inside the parent's AnimatePresence (which then plays the same way out).
 */
export function CmsModalFrame({
    onClose,
    label,
    className = 'max-w-lg',
    z = 'z-[100]',
    children,
}: FrameProps) {
    const pane = useRef<HTMLDivElement>(null);
    useDialogKeys(pane, onClose);
    // opened over another modal? (read once, as it opens)
    const [nested] = useState(
        () =>
            typeof document !== 'undefined' &&
            document.querySelector('[role="dialog"]') !== null,
    );

    const modal = (
        <div
            className={`fixed inset-0 ${z} flex items-center justify-center p-4`}
        >
            <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1, transition: MODAL_ENTER }}
                exit={MODAL_EXIT}
                aria-hidden
                className="fixed inset-0"
                style={
                    nested ? MODAL_BACKDROP_STYLE_NESTED : MODAL_BACKDROP_STYLE
                }
                onClick={onClose}
            />
            <motion.div
                ref={pane}
                tabIndex={-1}
                role="dialog"
                aria-modal="true"
                aria-label={label}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1, transition: MODAL_ENTER }}
                exit={MODAL_EXIT}
                className={`relative max-h-[calc(100dvh-2rem)] w-full overflow-y-auto overscroll-contain outline-none ${className} rounded-2xl border border-violet-500/20 bg-[#060c1a] p-6 shadow-2xl`}
            >
                {children}
            </motion.div>
        </div>
    );

    // Placed at the top of the CMS area (not inside the page), so the backdrop also covers and blurs the sidebar and
    // the top bar, as the lock screen does.
    const root =
        typeof document === 'undefined'
            ? null
            : document.querySelector('.cms-glass');

    return root ? createPortal(modal, root) : modal;
}
