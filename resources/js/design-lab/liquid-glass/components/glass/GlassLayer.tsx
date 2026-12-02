import type { ReactNode } from 'react';

type GlassLayerProps = {
    /** Which mode this layer belongs to; used to move focus into it. */
    group: string;
    active: boolean;
    anim?: string;
    className?: string;
    children: ReactNode;
};

/**
 * Content for one mode, stacked inside a glass shape. Inactive layers stay
 * mounted so GSAP can animate them out, but are inert: not clickable,
 * focusable or announced.
 */
export function GlassLayer({
    group,
    active,
    anim,
    className = '',
    children,
}: GlassLayerProps) {
    return (
        <div
            data-group={group}
            data-anim={anim}
            inert={!active}
            aria-hidden={!active}
            className={`absolute inset-0 text-(--glass-ink) transition-colors duration-500 ${
                active ? '' : 'pointer-events-none'
            } ${className}`}
        >
            {children}
        </div>
    );
}
