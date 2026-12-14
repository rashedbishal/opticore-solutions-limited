import { useRef, useState } from 'react';
import { useGlassBody } from './useGlassBody';
import { pill, usePainter } from './usePainter';

/** Electric Blue, from the brand guide. */
const BLUE = '#2452d9';
const EMPTY = 'rgb(120 128 140 / 0.35)';
const RAINBOW = [
    '#2aa7d8',
    '#43428f',
    '#c0167a',
    '#c81f45',
    '#e8d444',
    '#37a853',
];

interface GlassSliderProps {
    /** 0 to 100. */
    value: number;
    onChange: (value: number) => void;
    label: string;
    /** `value`: a filled track and capsule thumb. `color`: a gradient and
     * round thumb. */
    variant?: 'value' | 'color';
}

/**
 * A slider with a glass thumb over a track drawn behind it. The input itself
 * is a native range, so pointer, keyboard and screen readers work as usual.
 */
export function GlassSlider({
    value,
    onChange,
    label,
    variant = 'value',
}: GlassSliderProps) {
    const color = variant === 'color';
    const size = color ? { width: 54, height: 54 } : { width: 66, height: 42 };
    const trackHeight = color ? 28 : 12;
    const root = useRef<HTMLDivElement>(null);
    const thumb = useRef<HTMLSpanElement>(null);
    // The capsule stretches readily; the round thumb only when flung, and
    // it keeps closer to the finger.
    const handle = useGlassBody(thumb, {
        draggable: false,
        elastic: color ? 1700 : 1000,
        follow: color ? 4 : undefined,
    });
    // The round thumb eases to a tap or key press, but not behind a drag.
    const pressedAt = useRef(0);
    const [dragging, setDragging] = useState(false);

    usePainter({
        key: () => {
            const box = root.current?.getBoundingClientRect();

            return box ? `${box.left} ${box.top} ${box.width} ${value}` : '';
        },
        draw: (ctx) => {
            const box = root.current?.getBoundingClientRect();

            if (!box) {
                return;
            }

            const y = box.top + (box.height - trackHeight) / 2;

            if (color) {
                const gradient = ctx.createLinearGradient(
                    box.left,
                    0,
                    box.right,
                    0,
                );
                RAINBOW.forEach((stop, i) =>
                    gradient.addColorStop(i / (RAINBOW.length - 1), stop),
                );
                ctx.fillStyle = gradient;
                pill(ctx, box.left, y, box.width, trackHeight);
                ctx.fill();

                return;
            }

            ctx.fillStyle = EMPTY;
            pill(ctx, box.left, y, box.width, trackHeight);
            ctx.fill();
            // Filled up to the thumb's centre.
            const centre =
                size.width / 2 + ((box.width - size.width) * value) / 100;
            ctx.fillStyle = BLUE;
            pill(ctx, box.left, y, centre, trackHeight);
            ctx.fill();
        },
    });

    const release = () => {
        setDragging(false);
        handle.current?.release();
    };

    return (
        <div ref={root} className="relative h-16 w-72 max-w-full shrink-0">
            <span
                className={`pointer-events-none absolute ${color && !dragging ? 'transition-[left] duration-200 ease-out motion-reduce:transition-none' : ''}`}
                style={{
                    ...size,
                    top: `calc(50% - ${size.height / 2}px)`,
                    left: `calc((100% - ${size.width}px) * ${value / 100})`,
                }}
            >
                <span ref={thumb} className="gl-body block h-full w-full" />
            </span>
            <input
                type="range"
                min={0}
                max={100}
                value={value}
                aria-label={label}
                className="gl-range"
                style={{ '--gl-thumb': `${size.width}px` } as object}
                onChange={(e) => onChange(Number(e.target.value))}
                onPointerDown={(e) => {
                    pressedAt.current = e.clientX;
                    handle.current?.press(e.clientX, e.clientY);
                }}
                onPointerMove={(e) => {
                    // A few px of jitter is still a tap.
                    if (
                        e.buttons & 1 &&
                        Math.abs(e.clientX - pressedAt.current) > 6
                    ) {
                        setDragging(true);
                    }
                }}
                onPointerUp={release}
                onPointerCancel={release}
                onFocus={(e) =>
                    handle.current?.setFocused(
                        e.currentTarget.matches(':focus-visible'),
                    )
                }
                onBlur={() => handle.current?.setFocused(false)}
            />
        </div>
    );
}
