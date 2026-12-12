import type { HTMLAttributes, ReactNode } from 'react';

/**
 * A card that behaves like the demo's modal sheet. The shared glass layer draws its glass and
 * moves it with the demo's own springs (press anywhere, drag, jelly release, hover lean). Keep this
 * element free of CSS transitions and framer-motion transforms: they would fight those springs.
 */
export default function SheetCard({
    children,
    className = '',
    ...rest
}: { children: ReactNode } & HTMLAttributes<HTMLDivElement>) {
    return (
        <div
            data-gl-sheet=""
            className={`relative flex flex-col rounded-xl p-6 ${className}`}
            {...rest}
        >
            {children}
        </div>
    );
}
