import type { Painter } from '../renderer/GlassEngine';
import { useEffect, useRef } from 'react';
import { useGlassEngine } from './GlassStage';

/** Draw behind the glass for as long as the component is mounted. */
export function usePainter(painter: Painter) {
    const engine = useGlassEngine();
    const latest = useRef(painter);

    useEffect(() => {
        latest.current = painter;
    });

    useEffect(
        () =>
            engine.addPainter({
                key: () => latest.current.key(),
                draw: (ctx) => latest.current.draw(ctx),
            }),
        [engine],
    );
}

/** A pill, as a path: for tracks drawn behind the glass. */
export function pill(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    width: number,
    height: number,
) {
    ctx.beginPath();
    ctx.roundRect(x, y, Math.max(width, height), height, height / 2);
}
