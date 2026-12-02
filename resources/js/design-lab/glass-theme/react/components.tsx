import type { GlassBodyHandle } from '../renderer/GlassEngine';
import type { PresetName } from '../tokens';
import type {
    CSSProperties,
    InputHTMLAttributes,
    KeyboardEvent,
    PointerEvent,
    ReactNode,
    Ref,
    RefObject,
} from 'react';
import { useRef } from 'react';
import { useGlassBody } from './useGlassBody';

/**
 * Pointer + keyboard wiring shared by every interactive glass element.
 * Handlers only touch the body handle; React state is never involved, so
 * interaction feedback runs at frame rate with no re-renders.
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
            handle.current?.release();
        },
        onPointerDown: (e: PointerEvent<HTMLElement>) => {
            handle.current?.press(e.clientX, e.clientY);
        },
        onPointerUp: () => handle.current?.release(),
        onPointerCancel: () => handle.current?.release(),
        onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
            if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) {
                const r = e.currentTarget.getBoundingClientRect();
                handle.current?.press(
                    r.left + r.width / 2,
                    r.top + r.height / 2,
                );
            }
        },
        onKeyUp: () => handle.current?.release(),
        onFocus: (e: { currentTarget: HTMLElement }) => {
            handle.current?.setFocused(
                e.currentTarget.matches(':focus-visible'),
            );
        },
        onBlur: () => handle.current?.setFocused(false),
    };
}

interface GlassButtonProps {
    label: string;
    onClick?: () => void;
    preset?: PresetName;
    className?: string;
    style?: CSSProperties;
}

/** A glass pill button. Its label is drawn inside the glass. */
export function GlassButton({
    label,
    onClick,
    preset,
    className = '',
    style,
}: GlassButtonProps) {
    const ref = useRef<HTMLButtonElement>(null);
    const handle = useGlassBody(ref, { label: label.toUpperCase(), preset });

    return (
        <button
            ref={ref}
            type="button"
            className={`gl-hit gl-body ${className}`}
            style={style}
            onClick={onClick}
            {...glassInteractions(handle)}
        >
            <span className="gl-label-dom">{label}</span>
        </button>
    );
}

interface GlassPanelProps {
    radius?: number;
    preset?: PresetName;
    className?: string;
    style?: CSSProperties;
    children?: ReactNode;
}

/** A static glass panel (card, container). Content is regular DOM on top; `firm` by default. */
export function GlassPanel({
    radius = 32,
    preset = 'firm',
    className = '',
    style,
    children,
}: GlassPanelProps) {
    const ref = useRef<HTMLDivElement>(null);
    useGlassBody(ref, { radius, preset });

    return (
        <div
            ref={ref}
            className={`gl-body ${className}`}
            style={{ '--gl-radius': `${radius}px`, ...style } as CSSProperties}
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
 * A text field: an inset well in the glass it sits on. Typed text is real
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
