import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
    /** Why the action cannot be used now. Empty: an ordinary button. */
    blocked?: string | null;
    children: ReactNode;
};

const WIDTH = 256;

/**
 * A button that can be switched off with a reason. Switched off, it looks disabled but can still be reached: pointing
 * at it, moving the keyboard to it or tapping it (phones) shows the reason in a small label, which screen readers read
 * as its description. Escape hides the label. The label is drawn above the page, so a card cannot cut it off.
 */
export default function BlockedButton({
    blocked,
    children,
    onClick,
    className,
    ...rest
}: Props) {
    const id = useId();
    const ref = useRef<HTMLButtonElement>(null);
    const [at, setAt] = useState<{ x: number; y: number } | null>(null);

    const show = () => {
        const r = ref.current?.getBoundingClientRect();

        if (r) {
            // centred above the button, kept inside the screen even at its widest
            const half = Math.min(WIDTH, window.innerWidth - 16) / 2;
            const x = Math.min(
                Math.max(r.left + r.width / 2, half + 8),
                window.innerWidth - half - 8,
            );
            setAt({ x, y: r.top - 8 });
        }
    };
    const hide = () => setAt(null);

    useEffect(() => {
        if (!at) {
            return;
        }

        const onKey = (e: KeyboardEvent) => e.key === 'Escape' && hide();
        window.addEventListener('keydown', onKey);
        window.addEventListener('scroll', hide, true);
        window.addEventListener('resize', hide);

        return () => {
            window.removeEventListener('keydown', onKey);
            window.removeEventListener('scroll', hide, true);
            window.removeEventListener('resize', hide);
        };
    }, [at]);

    if (!blocked) {
        return (
            <button className={className} onClick={onClick} {...rest}>
                {children}
            </button>
        );
    }

    return (
        <>
            <button
                {...rest}
                ref={ref}
                className={className}
                aria-disabled="true"
                aria-describedby={id}
                // a press (a tap on a phone) shows the reason; it goes when the focus moves on, with Escape or a scroll
                onClick={(e) => {
                    e.preventDefault();
                    show();
                }}
                onPointerEnter={(e) => e.pointerType === 'mouse' && show()}
                onPointerLeave={(e) => e.pointerType === 'mouse' && hide()}
                onFocus={show}
                onBlur={hide}
            >
                {children}
            </button>
            {/* always in the page, so screen readers can read the reason; shown on demand */}
            <span id={id} className="sr-only">
                {blocked}
            </span>
            {at &&
                createPortal(
                    <span
                        aria-hidden="true"
                        data-gl-skip
                        className="cms-blocked-tip"
                        style={{ left: at.x, top: at.y }}
                    >
                        {blocked}
                    </span>,
                    document.querySelector('.cms-glass') ?? document.body,
                )}
        </>
    );
}
