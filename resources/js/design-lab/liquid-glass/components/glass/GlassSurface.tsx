import type { CSSProperties, ReactNode } from 'react';

type GlassSurfaceProps = {
    /** Hook for the GSAP builders, e.g. `data-anim="blob"`. */
    anim: string;
    variant?: 'blob' | 'sheet';
    /** Receives pointer input; clicks anywhere else count as "outside". */
    interactive?: boolean;
    className?: string;
    style?: CSSProperties;
    children?: ReactNode;
};

/** A liquid-glass body. Size, radius and transforms are driven by GSAP. */
export function GlassSurface({
    anim,
    variant = 'blob',
    interactive = false,
    className = '',
    style,
    children,
}: GlassSurfaceProps) {
    return (
        <div
            data-anim={anim}
            data-glass={interactive || undefined}
            className={`liquid-glass ${variant === 'sheet' ? 'liquid-glass--sheet' : ''} ${
                interactive ? 'pointer-events-auto' : 'pointer-events-none'
            } ${className}`}
            style={style}
        >
            {children}
        </div>
    );
}
