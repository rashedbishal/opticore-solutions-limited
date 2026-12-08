import '../glass-theme/glass-theme.css';

import type { LayerSource } from '../glass-theme/renderer/GlassEngine';
import type { RefObject } from 'react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
    GlassButton,
    glassInteractions,
} from '../glass-theme/react/components';
import { GlassStage, useGlassEngine } from '../glass-theme/react/GlassStage';
import { useGlassBody } from '../glass-theme/react/useGlassBody';
import { Controls } from './Controls';

/** How long a split or a join takes, ms. */
const SPLIT_MS = 700;
/** Grid spacing and the two coloured discs behind the glass. */
const GRID = 48;
const DISCS = [
    { x: 0.3, y: 0.62, r: 90, color: '#ff5d8f' },
    { x: 0.68, y: 0.36, r: 110, color: '#2ec4b6' },
];

/**
 * A faint grid and two coloured discs, drawn behind the glass so that
 * bending and colour pick-up can be judged.
 */
function useSpecimenBackdrop(scroller: RefObject<HTMLElement | null>) {
    const engine = useGlassEngine();

    useEffect(() => {
        const canvas = document.createElement('canvas');
        const layer: LayerSource = { canvas, dirty: true };
        const ctx = canvas.getContext('2d');
        let drawn = '';
        engine.setLayer(layer);

        const unframe = engine.onFrame(() => {
            const w = window.innerWidth;
            const h = window.innerHeight;
            // The grid and discs scroll with the page.
            const scrolled = scroller.current?.scrollTop ?? 0;
            const key = `${w} ${h} ${scrolled}`;

            if (!ctx || key === drawn) {
                return;
            }

            drawn = key;
            const scale = Math.min(window.devicePixelRatio || 1, 1.5);
            canvas.width = Math.round(w * scale);
            canvas.height = Math.round(h * scale);
            ctx.setTransform(scale, 0, 0, scale, 0, 0);
            ctx.strokeStyle = 'rgb(30 40 80 / 0.14)';
            ctx.lineWidth = 1;
            ctx.beginPath();

            for (let x = (w / 2) % GRID; x < w; x += GRID) {
                ctx.moveTo(x, 0);
                ctx.lineTo(x, h);
            }

            for (
                let y = (((h / 2 - scrolled) % GRID) + GRID) % GRID;
                y < h;
                y += GRID
            ) {
                ctx.moveTo(0, y);
                ctx.lineTo(w, y);
            }

            ctx.stroke();

            for (const disc of DISCS) {
                ctx.fillStyle = disc.color;
                ctx.beginPath();
                ctx.arc(
                    w * disc.x,
                    h * disc.y - scrolled,
                    disc.r,
                    0,
                    Math.PI * 2,
                );
                ctx.fill();
            }

            layer.dirty = true;
        });

        return () => {
            unframe();
            engine.setLayer(null);
        };
    }, [engine, scroller]);
}

/**
 * A capsule that splits into a circle and a capsule on a tap, and joins on
 * the next. Joined, the circle rests inside the capsule's end, unseen. Only
 * their wrappers move; the glass follows and makes the neck.
 */
function SplitCapsule() {
    const engine = useGlassEngine();
    const circle = useRef<HTMLButtonElement>(null);
    const capsule = useRef<HTMLButtonElement>(null);
    const circleSlot = useRef<HTMLDivElement>(null);
    const capsuleSlot = useRef<HTMLDivElement>(null);
    const circleBody = useGlassBody(circle, { draggable: false });
    const capsuleBody = useGlassBody(capsule, { draggable: false });
    const [split, setSplit] = useState(false);
    const first = useRef(true);

    useLayoutEffect(() => {
        const bodies = [circleBody.current, capsuleBody.current];

        if (first.current) {
            first.current = false;
            circleBody.current?.setVisible(false);

            return;
        }

        // Liquid only while they move; any bump smooths out afterwards.
        circleBody.current?.setVisible(true);
        bodies.forEach((body) => body?.setLiquid(true));
        const timing = { duration: SPLIT_MS, easing: 'ease-in-out' };
        const calm = engine.isCalm();
        // Splitting, it lengthens first and then lets go; joining, the one
        // capsule runs a little long before it draws itself in.
        const moves = calm
            ? []
            : [
                  circleSlot.current?.animate?.(
                      split
                          ? [
                                { left: '0px' },
                                { left: '-34px', offset: 0.35 },
                                { left: '-46px', offset: 0.72 },
                                { left: '-40px' },
                            ]
                          : [{ left: '-40px' }, { left: '0px' }],
                      timing,
                  ),
                  capsuleSlot.current?.animate?.(
                      split
                          ? [
                                { left: '0px', width: '240px' },
                                {
                                    left: '-12px',
                                    width: '264px',
                                    offset: 0.35,
                                },
                                {
                                    left: '84px',
                                    width: '164px',
                                    offset: 0.72,
                                },
                                { left: '80px', width: '160px' },
                            ]
                          : [
                                { left: '80px', width: '160px' },
                                { left: '-8px', width: '262px', offset: 0.7 },
                                { left: '0px', width: '240px' },
                            ],
                      timing,
                  ),
              ];
        const id = window.setTimeout(() => {
            bodies.forEach((body) => body?.setLiquid(false));
            circleBody.current?.setVisible(split);
        }, SPLIT_MS + 150);

        return () => {
            window.clearTimeout(id);
            moves.forEach((move) => move?.cancel());
        };
    }, [split, engine, circleBody, capsuleBody]);

    const toggle = () => setSplit((value) => !value);

    return (
        <div className="relative h-20 w-60 shrink-0">
            <div
                ref={circleSlot}
                className="absolute top-0 h-20 w-20"
                style={{ left: split ? -40 : 0 }}
            >
                <button
                    ref={circle}
                    type="button"
                    tabIndex={split ? 0 : -1}
                    aria-label="Join the circle and capsule"
                    className="gl-hit gl-body absolute inset-0"
                    onClick={toggle}
                    {...glassInteractions(circleBody)}
                />
            </div>
            <div
                ref={capsuleSlot}
                className="absolute top-0 h-20"
                style={{
                    left: split ? 80 : 0,
                    width: split ? 160 : 240,
                }}
            >
                <button
                    ref={capsule}
                    type="button"
                    aria-label={split ? 'Join' : 'Split the capsule'}
                    className="gl-hit gl-body absolute inset-0"
                    onClick={toggle}
                    {...glassInteractions(capsuleBody)}
                />
            </div>
        </div>
    );
}

/** A plain draggable glass circle. */
function Circle() {
    const ref = useRef<HTMLButtonElement>(null);
    const handle = useGlassBody(ref, {});

    return (
        <button
            ref={ref}
            type="button"
            aria-label="Glass circle"
            className="gl-hit gl-body gl-drag h-24 w-24 shrink-0"
            {...glassInteractions(handle)}
        />
    );
}

function Specimens() {
    const scroller = useRef<HTMLElement>(null);
    useSpecimenBackdrop(scroller);

    return (
        <main
            ref={scroller}
            className="relative h-dvh overflow-x-hidden overflow-y-auto px-4 text-center select-none"
        >
            {/* The first screen: splitting and merging. */}
            <div className="flex min-h-dvh flex-col items-center justify-center gap-16 py-16">
                <section className="flex flex-col items-center gap-5">
                    <h1 className="text-2xl font-semibold text-(--gl-ink-active)">
                        Split and join
                    </h1>
                    <SplitCapsule />
                    <p className="text-sm text-(--gl-ink)">Tap the capsule.</p>
                </section>

                <section className="flex flex-col items-center gap-5">
                    <h2 className="text-2xl font-semibold text-(--gl-ink-active)">
                        Merge by dragging
                    </h2>
                    <div className="flex flex-wrap items-center justify-center gap-10">
                        <Circle />
                        <GlassButton label="First" className="h-14 w-36" />
                        <GlassButton label="Second" className="h-14 w-36" />
                    </div>
                    <p className="text-sm text-(--gl-ink)">
                        Drag one onto another.
                    </p>
                </section>
            </div>
            <Controls />
        </main>
    );
}

export default function SpecimensDemo() {
    return (
        <GlassStage droplet>
            <Specimens />
        </GlassStage>
    );
}
