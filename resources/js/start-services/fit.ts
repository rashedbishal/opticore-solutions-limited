/**
 * Sizes tiles from the room there is: any number of them fills the box without
 * scrolling, and everything inside scales from one unit. Done once per resize
 * here, not with container queries, which inside a wrapping layout are first
 * answered at zero height and restart every animation on every frame.
 */
import type { RefObject } from 'react';
import { useLayoutEffect, useState } from 'react';

export interface Box {
    width: number;
    height: number;
}

export function useBox(ref: RefObject<HTMLElement | null>, key: unknown) {
    const [box, setBox] = useState<Box>({ width: 0, height: 0 });

    useLayoutEffect(() => {
        const node = ref.current;

        if (!node) {
            return;
        }

        const read = () =>
            setBox({ width: node.clientWidth, height: node.clientHeight });
        read();
        const observer = new ResizeObserver(read);
        observer.observe(node);

        return () => observer.disconnect();
    }, [ref, key]);

    return box;
}

/**
 * The columns and rows that give `count` tiles the most room at about `ratio`
 * (width to height).
 */
export function fit(count: number, box: Box, gap: number, ratio: number) {
    let best = { columns: 1, rows: count || 1, width: 0, height: 0 };
    let room = -1;

    for (let columns = 1; columns <= count; columns++) {
        const rows = Math.ceil(count / columns);
        const width = (box.width - gap * (columns - 1)) / columns;
        const height = (box.height - gap * (rows - 1)) / rows;
        const score = Math.min(width / ratio, height);

        if (score > room) {
            room = score;
            best = { columns, rows, width, height };
        }
    }

    return best;
}
