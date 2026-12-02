import type { ReactNode } from 'react';

type GlassIconButtonProps = {
    label: string;
    onClick: () => void;
    /** Horizontal offset of the button centre from the glass centre, in stage px. */
    offsetX?: number;
    /** Hit area diameter, in stage px. */
    hit?: number;
    disabled?: boolean;
    /** Receives focus when its group becomes active. */
    primary?: boolean;
    children: ReactNode;
};

/** Round icon button sitting inside a glass shape. */
export function GlassIconButton({
    label,
    onClick,
    offsetX = 0,
    hit = 240,
    disabled = false,
    primary = false,
    children,
}: GlassIconButtonProps) {
    return (
        <button
            type="button"
            aria-label={label}
            disabled={disabled}
            data-autofocus={primary || undefined}
            onClick={onClick}
            className="group absolute top-1/2 left-1/2 grid -translate-1/2 cursor-pointer place-items-center rounded-full transition-[background-color,opacity] duration-200 hover:bg-white/20 focus-visible:outline-[6px] focus-visible:outline-offset-[-6px] focus-visible:outline-(--glass-ink) disabled:cursor-default disabled:opacity-30 disabled:hover:bg-transparent"
            style={{ width: hit, height: hit, marginLeft: offsetX }}
        >
            <span className="transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] group-hover:scale-110 group-active:scale-90 group-disabled:scale-100">
                {children}
            </span>
        </button>
    );
}
