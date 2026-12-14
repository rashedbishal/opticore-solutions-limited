import { describe, expect, it } from 'vitest';
import {
    BREAK_AT,
    fillet,
    flow,
    holds,
    JOIN_AT,
    neck,
    waist,
} from '../../design-lab/glass-theme/physics/liquid';

const circle = { x: 0, y: 0, hw: 40, hh: 40 };
const capsule = (x: number) => ({ x, y: 0, hw: 80, hh: 40 });

describe('droplet necks', () => {
    it('measures the space between a circle and a capsule', () => {
        // Circle's edge at 40, capsule's at 150 - 80 = 70.
        const n = neck(circle, capsule(150));

        expect(n.gap).toBeCloseTo(30);
        expect(n.bx).toBeCloseTo(110);
    });

    it('jumps across when close and holds on longer when parting', () => {
        const between = (JOIN_AT + BREAK_AT) / 2;

        expect(holds(between, false)).toBe(false);
        expect(holds(between, true)).toBe(true);
        expect(holds(BREAK_AT + 1, true)).toBe(false);
    });

    it('thins as the pair parts', () => {
        expect(waist(-10)).toBe(1);
        expect(waist(10)).toBeLessThan(waist(0));
        expect(waist(BREAK_AT - 1)).toBeCloseTo(0.22);
    });

    it('curves a neck that touches both ends without a corner', () => {
        const n = neck(circle, { x: 100, y: 0, hw: 30, hh: 30 });
        const side = fillet(n, 12)!;
        const length = n.bx - n.ax;

        expect(Math.hypot(side.x, side.y)).toBeCloseTo(n.ra + side.radius);
        expect(Math.hypot(length - side.x, side.y)).toBeCloseTo(
            n.rb + side.radius,
        );
        expect(side.y - side.radius).toBeCloseTo(12);
    });

    it('rounds the corners between unlike shapes only', () => {
        expect(flow(neck(capsule(0), capsule(100)))).toBe(0);
        expect(flow(neck(circle, { x: 60, y: 0, hw: 70, hh: 28 }))).toBe(24);
    });
});
