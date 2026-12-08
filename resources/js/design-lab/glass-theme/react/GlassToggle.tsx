import { useRef } from 'react';
import { useGlassBody } from './useGlassBody';
import { pill, usePainter } from './usePainter';

/** Track and thumb sizes, px. The thumb is far larger than its track, so
 * clear glass shows around the colour. */
const TRACK = { width: 84, height: 16 };
const THUMB = { width: 62, height: 46 };
/** How far the thumb reaches past the ends of the track. */
const OVERHANG = 5;
/** Electric Blue (brand) when on, grey when off. */
const ON = [36, 82, 217];
const OFF = [150, 157, 156];
/** Travel speed at which the thumb is fully stretched, px/s. */
const STRETCH_AT = 340;

interface GlassToggleProps {
    checked: boolean;
    onChange: (checked: boolean) => void;
    label: string;
}

/**
 * A switch: a glass capsule sliding over a coloured track. It stretches on
 * the way, and the track's colour follows it across.
 */
export function GlassToggle({ checked, onChange, label }: GlassToggleProps) {
    const track = useRef<HTMLSpanElement>(null);
    const mover = useRef<HTMLSpanElement>(null);
    const thumb = useRef<HTMLSpanElement>(null);
    const handle = useGlassBody(thumb, {
        draggable: false,
        elastic: STRETCH_AT,
    });
    const travel = TRACK.width - THUMB.width + OVERHANG * 2;

    // How far across the thumb is now, 0 (off) to 1 (on).
    const across = (box: DOMRect, at: DOMRect) =>
        Math.min(1, Math.max(0, (at.left - box.left + OVERHANG) / travel));

    usePainter({
        key: () => {
            const box = track.current?.getBoundingClientRect();
            const at = mover.current?.getBoundingClientRect();

            return box && at ? `${box.left} ${box.top} ${at.left}` : '';
        },
        draw: (ctx) => {
            const box = track.current?.getBoundingClientRect();
            const at = mover.current?.getBoundingClientRect();

            if (!box || !at) {
                return;
            }

            const t = across(box, at);
            const mix = OFF.map((off, i) => off + (ON[i] - off) * t);
            ctx.fillStyle = `rgb(${mix.join(' ')})`;
            pill(ctx, box.left, box.top, box.width, box.height);
            ctx.fill();
        },
    });

    return (
        <button
            type="button"
            role="switch"
            aria-checked={checked}
            aria-label={label}
            className="gl-hit relative flex h-14 w-28 shrink-0 items-center justify-center"
            onClick={() => onChange(!checked)}
            onPointerDown={(e) => handle.current?.press(e.clientX, e.clientY)}
            onPointerUp={() => handle.current?.release()}
            onPointerCancel={() => handle.current?.release()}
            onPointerLeave={() => handle.current?.release()}
        >
            <span ref={track} className="relative block" style={TRACK}>
                <span
                    ref={mover}
                    className="absolute transition-[left] duration-400 ease-in-out motion-reduce:transition-none"
                    style={{
                        ...THUMB,
                        top: (TRACK.height - THUMB.height) / 2,
                        left: checked ? travel - OVERHANG : -OVERHANG,
                    }}
                >
                    <span ref={thumb} className="gl-body block h-full w-full" />
                </span>
            </span>
        </button>
    );
}
