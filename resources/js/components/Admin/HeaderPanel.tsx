import type { KeyboardEvent, ReactNode, RefObject } from 'react';
import { AnimatePresence, m as motion } from 'framer-motion';
import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { MODAL_ENTER } from './cmsModalMotion';

interface Props {
    open: boolean;
    onClose: () => void;
    /** the accessible name of the panel */
    label: string;
    /** the button in the top bar that opens it */
    button: RefObject<HTMLButtonElement | null>;
    className?: string;
    children: ReactNode;
}

/**
 * A panel that opens under the CMS top bar. It is placed outside the bar: the bar blurs what is behind it, and a
 * browser does not let glass inside such an element blur the page as well, so the page showed through sharp.
 * Its right edge is the page content's right edge, and it never grows past the screen.
 */
export default function HeaderPanel({ open, ...panel }: Props) {
    const root =
        typeof document === 'undefined'
            ? null
            : document.querySelector('.cms-glass');

    return root
        ? createPortal(
              <AnimatePresence>{open && <Panel {...panel} />}</AnimatePresence>,
              root,
          )
        : null;
}

function Panel({
    onClose,
    label,
    button,
    className = '',
    children,
}: Omit<Props, 'open'>) {
    const ref = useRef<HTMLDivElement>(null);

    useEffect(() => {
        ref.current?.focus({ preventScroll: true });
    }, []);

    useEffect(() => {
        const onPointerDown = (event: PointerEvent) => {
            const target = event.target as Node;

            if (
                !ref.current?.contains(target) &&
                !button.current?.contains(target)
            ) {
                onClose();
            }
        };
        const onKeyDown = (event: globalThis.KeyboardEvent) => {
            if (event.key === 'Escape') {
                onClose();
                button.current?.focus({ preventScroll: true });
            }
        };

        document.addEventListener('pointerdown', onPointerDown);
        document.addEventListener('keydown', onKeyDown);

        return () => {
            document.removeEventListener('pointerdown', onPointerDown);
            document.removeEventListener('keydown', onKeyDown);
        };
    }, [button, onClose]);

    // Tabbing out of either end goes back to the button, where the panel belongs in the reading order.
    const onTab = (event: KeyboardEvent<HTMLDivElement>) => {
        if (event.key !== 'Tab') {
            return;
        }

        const stops = [
            ...event.currentTarget.querySelectorAll<HTMLElement>(
                'a[href], button:not(:disabled)',
            ),
        ];
        const at = document.activeElement;
        const leaving = event.shiftKey
            ? at === event.currentTarget || at === stops[0]
            : stops.length === 0 || at === stops.at(-1);

        if (leaving) {
            event.preventDefault();
            onClose();
            button.current?.focus({ preventScroll: true });
        }
    };

    return (
        <motion.div
            ref={ref}
            role="dialog"
            aria-label={label}
            tabIndex={-1}
            onKeyDown={onTab}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: MODAL_ENTER }}
            exit={{ opacity: 0, transition: { duration: 0.18 } }}
            className={`fixed top-16 right-4 z-[90] flex max-h-[calc(100dvh-5rem)] w-[min(22rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-violet-500/20 bg-[#060c1a] shadow-2xl outline-none sm:right-6 lg:right-8 ${className}`}
        >
            {children}
        </motion.div>
    );
}
