import type { ReactNode } from 'react';
import { AnimatePresence, m as motion } from 'framer-motion';
import { useEffect, useRef } from 'react';

// Room for the glass's shadows inside the clip, as in components/UI/Fold
const ROOM = 14;

/**
 * Shows and hides a section that a button elsewhere opens, with the motion of the sidebar's folding groups. (For a
 * section under its own heading use components/UI/Fold.) `gap` is the space a `space-y-*` parent adds in front of it,
 * which would otherwise come and go in one jump.
 */
export default function Reveal({
    open,
    gap = 0,
    children,
}: {
    open: boolean;
    gap?: number;
    children: ReactNode;
}) {
    const before = useRef(open);

    useEffect(() => {
        if (before.current !== open) {
            before.current = open;
            window.dispatchEvent(new Event('ui:fold'));
        }
    }, [open]);

    const closed = {
        height: 0,
        opacity: 0,
        marginTop: -gap,
        marginBottom: 0,
        paddingBottom: 0,
    };

    return (
        <AnimatePresence initial={false}>
            {open && (
                <motion.div
                    initial={closed}
                    animate={{
                        height: 'auto',
                        opacity: 1,
                        marginTop: 0,
                        marginBottom: -ROOM,
                        paddingBottom: ROOM,
                    }}
                    exit={closed}
                    transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                    className="overflow-hidden"
                    style={{
                        marginInline: -ROOM,
                        paddingInline: ROOM,
                    }}
                >
                    {children}
                </motion.div>
            )}
        </AnimatePresence>
    );
}
