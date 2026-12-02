import type { SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement> & { size: number; weight?: number };

function Icon({ size, weight = 2, children, ...rest }: IconProps) {
    return (
        <svg
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={weight}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            {...rest}
            // Soft halo in the opposite tone keeps icons legible over busy backdrops (the dune's black side).
            style={{
                filter: 'drop-shadow(0 0 5px var(--glass-halo, transparent))',
                ...rest.style,
            }}
        >
            {children}
        </svg>
    );
}

type Props = Omit<IconProps, 'children'>;

export const ChevronLeft = (p: Props) => (
    <Icon {...p}>
        <path d="M15.5 3 6.5 12l9 9" />
    </Icon>
);
export const ChevronRight = (p: Props) => (
    <Icon {...p}>
        <path d="m8.5 3 9 9-9 9" />
    </Icon>
);
export const Plus = (p: Props) => (
    <Icon {...p}>
        <path d="M12 2.5v19M2.5 12h19" />
    </Icon>
);
export const Ring = (p: Props) => (
    <Icon {...p}>
        <circle cx="12" cy="12" r="9.5" />
    </Icon>
);
export const Close = (p: Props) => (
    <Icon {...p}>
        <path d="m4 4 16 16M20 4 4 20" />
    </Icon>
);
export const Triangle = (p: Props) => (
    <Icon {...p}>
        <path d="M12 3 21.5 20h-19z" />
    </Icon>
);
export const Square = (p: Props) => (
    <Icon {...p}>
        <rect x="3" y="3" width="18" height="18" rx="1.5" />
    </Icon>
);
export const Hexagon = (p: Props) => (
    <Icon {...p}>
        <path d="m12 2.5 8.5 4.75v9.5L12 21.5l-8.5-4.75v-9.5z" />
    </Icon>
);
