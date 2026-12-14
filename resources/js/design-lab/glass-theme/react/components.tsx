import type { GlassBodyHandle } from '../renderer/GlassEngine';
import type {
    CSSProperties,
    InputHTMLAttributes,
    KeyboardEvent,
    MouseEvent,
    PointerEvent,
    ReactNode,
    Ref,
    RefObject,
} from 'react';
import { useEffect, useRef } from 'react';
import { useGlassBody } from './useGlassBody';
import { usePanelInk } from './usePanelInk';

/** Per-body pointer state that must survive re-renders between events. */
const dragState = new WeakMap<object, { suppressClick: boolean }>();

function stateFor(handle: object) {
    let state = dragState.get(handle);

    if (!state) {
        state = { suppressClick: false };
        dragState.set(handle, state);
    }

    return state;
}

/** Elements inside a body that keep their own pointer behaviour. */
const OWN_POINTER = 'input, textarea, select, a, button, [data-no-drag]';

/**
 * Pointer + keyboard wiring shared by every interactive jelly element.
 * Hover lifts it a little; a press lifts it further and holds; moving while
 * held drags it (it springs home on release). Handlers only touch the body handle;
 * React state is never involved, so feedback runs at frame rate.
 */
export function glassInteractions(handle: RefObject<GlassBodyHandle | null>) {
    return {
        onPointerEnter: (e: PointerEvent<HTMLElement>) => {
            if (e.pointerType === 'mouse') {
                handle.current?.setHovered(true);
            }
        },
        onPointerLeave: () => {
            handle.current?.setHovered(false);
        },
        onPointerDown: (e: PointerEvent<HTMLElement>) => {
            const own = (e.target as Element).closest(OWN_POINTER);

            if (e.button !== 0 || (own && own !== e.currentTarget)) {
                return;
            }

            // Keep receiving moves while the finger is down, even off the body.
            e.currentTarget.setPointerCapture?.(e.pointerId);
            handle.current?.press(e.clientX, e.clientY);
        },
        onPointerMove: (e: PointerEvent<HTMLElement>) => {
            handle.current?.move(e.clientX, e.clientY);
        },
        onPointerUp: () => {
            stateFor(handle).suppressClick = handle.current?.release() ?? false;
        },
        onPointerCancel: () => {
            handle.current?.release();
        },
        // A drag must not also count as a click.
        onClickCapture: (e: MouseEvent<HTMLElement>) => {
            const state = stateFor(handle);

            if (state.suppressClick) {
                state.suppressClick = false;
                e.preventDefault();
                e.stopPropagation();
            }
        },
        onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
            if (
                (e.key === 'Enter' || e.key === ' ') &&
                !e.repeat &&
                e.target === e.currentTarget
            ) {
                const r = e.currentTarget.getBoundingClientRect();
                handle.current?.press(
                    r.left + r.width / 2,
                    r.top + r.height / 2,
                );
            }
        },
        onKeyUp: () => {
            handle.current?.release();
        },
        onFocus: (e: { currentTarget: HTMLElement; target: EventTarget }) => {
            if (e.target === e.currentTarget) {
                handle.current?.setFocused(
                    e.currentTarget.matches(':focus-visible'),
                );
            }
        },
        onBlur: () => handle.current?.setFocused(false),
    };
}

/** Hover only, for panels that can't be pressed or dragged. */
function hoverInteractions(handle: RefObject<GlassBodyHandle | null>) {
    return {
        onPointerEnter: (e: PointerEvent<HTMLElement>) => {
            if (e.pointerType === 'mouse') {
                handle.current?.setHovered(true);
            }
        },
        onPointerLeave: () => {
            handle.current?.setHovered(false);
        },
    };
}

interface GlassButtonProps {
    label: string;
    onClick?: () => void;
    className?: string;
    style?: CSSProperties;
    /** Accessible name when it differs from the visible label. */
    ariaLabel?: string;
    /** Show a sign instead of the written label. */
    mark?: 'plus';
}

/** A jelly pill button. Its label is drawn inside the jelly. */
export function GlassButton({
    label,
    onClick,
    className = '',
    style,
    ariaLabel,
    mark,
}: GlassButtonProps) {
    const ref = useRef<HTMLButtonElement>(null);
    // With a mark, the sign replaces the written label.
    const handle = useGlassBody(ref, {
        label: mark ? undefined : label.toUpperCase(),
        mark,
    });

    return (
        <button
            ref={ref}
            type="button"
            className={`gl-hit gl-body gl-drag ${className}`}
            style={style}
            onClick={onClick}
            aria-label={ariaLabel}
            {...glassInteractions(handle)}
        >
            <span className="gl-label-dom">{label}</span>
        </button>
    );
}

interface GlassPanelProps {
    radius?: number;
    /** Blur of what's behind, 0–1 (defaults to the theme's panel frost). */
    frost?: number;
    draggable?: boolean;
    /** The panel is changing shape. */
    changing?: boolean;
    /** In droplet glass, show its text and pictures as part of the glass. */
    ink?: boolean;
    className?: string;
    style?: CSSProperties;
    children?: ReactNode;
}

/**
 * A jelly panel (card, container). Content is regular DOM on top and moves
 * with the jelly. Firmer than a button, so content stays readable.
 */
export function GlassPanel({
    radius = 32,
    frost,
    draggable = true,
    changing = false,
    ink = false,
    className = '',
    style,
    children,
}: GlassPanelProps) {
    const ref = useRef<HTMLDivElement>(null);
    const handle = useGlassBody(ref, {
        radius,
        content: true,
        frost,
        draggable,
    });

    useEffect(() => {
        handle.current?.setChanging(changing);
    }, [changing, handle]);

    const inked = usePanelInk(ref, handle, ink);

    return (
        <div
            ref={ref}
            className={`gl-body ${draggable ? 'gl-drag' : ''} ${inked ? 'gl-inked' : ''} ${className}`}
            style={{ '--gl-radius': `${radius}px`, ...style } as CSSProperties}
            {...(draggable
                ? glassInteractions(handle)
                : hoverInteractions(handle))}
        >
            {children}
        </div>
    );
}

interface GlassFieldProps extends Omit<
    InputHTMLAttributes<HTMLInputElement>,
    'className' | 'style'
> {
    inputRef?: Ref<HTMLInputElement>;
    className?: string;
}

/**
 * A text field: an inset well in the jelly it sits on. Typed text is real
 * DOM (crisp, selectable, IME-safe); the well and its focus glow are glass.
 */
export function GlassField({
    inputRef,
    className = '',
    onFocus,
    onBlur,
    ...input
}: GlassFieldProps) {
    const ref = useRef<HTMLDivElement>(null);
    const handle = useGlassBody(ref, { variant: 'inset', radius: 18 });

    return (
        <div
            ref={ref}
            className={`gl-body gl-body--inset gl-field ${className}`}
        >
            <input
                ref={inputRef}
                {...input}
                onFocus={(e) => {
                    handle.current?.setFocused(true);
                    onFocus?.(e);
                }}
                onBlur={(e) => {
                    handle.current?.setFocused(false);
                    onBlur?.(e);
                }}
            />
        </div>
    );
}
