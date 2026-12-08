import { describe, expect, it } from 'vitest';
import {
    Floating,
    GENTLE,
    makeRoom,
} from '../../design-lab/glass-theme/physics/content';
import {
    CLOSE_MS,
    contentAt,
    OPEN_MS,
    SHARPEN_MS,
} from '../../design-lab/glass-theme/react/dropletMorph';

const words = (x: number, y = 0, hw = 30) => ({ x, y, hw, hh: 7 });

describe('floating content', () => {
    it('lags behind, overshoots, then rests', () => {
        const label = new Floating(0, 0);
        label.step(100, 0, false, 1 / 60);
        expect(label.x).toBeLessThan(20);

        let furthest = 0;

        for (let i = 0; i < 90; i++) {
            label.step(100, 0, false, 1 / 60);
            furthest = Math.max(furthest, label.x);
        }

        expect(furthest).toBeGreaterThan(110);
        expect(label.x).toBeCloseTo(100, 0);
    });

    it('settles more softly in a panel than in a button', () => {
        const text = new Floating(0, 0);
        let furthest = 0;

        for (let i = 0; i < 90; i++) {
            text.step(100, 0, false, 1 / 60, GENTLE);
            furthest = Math.max(furthest, text.x);
        }

        expect(furthest).toBeGreaterThan(102);
        expect(furthest).toBeLessThan(110);
        expect(text.x).toBeCloseTo(100, 0);
    });

    it('stays inside its glass', () => {
        const label = new Floating(90, -40);
        label.keepWithin(0, 0, 38, 19);

        expect([label.x, label.y]).toEqual([38, -19]);
    });
});

describe('making room', () => {
    const covers = (a: { x: number; y: number }, b: typeof a) =>
        Math.abs(b.x - a.x) < 60 && Math.abs(b.y - a.y) < 14;

    it('leaves labels that are apart where they are', () => {
        const { a, b } = makeRoom(words(0), words(100));

        expect([a.x, b.x]).toEqual([0, 100]);
    });

    it.each([55, 30, 10, 0, -10, -55])(
        'never lets them cover each other (%i px apart)',
        (apart) => {
            const { a, b } = makeRoom(words(0), words(apart));

            expect(covers(a, b)).toBe(false);
        },
    );
});

describe('content through a shape change', () => {
    it.each([
        ['opening', true, OPEN_MS],
        ['closing', false, CLOSE_MS],
    ])('blurs out, comes back and sharpens last when %s', (_n, open, ms) => {
        expect(contentAt(0, open)).toMatchObject({
            arriving: false,
            alpha: 1,
            soft: 0,
        });
        expect(contentAt(ms * 0.7, open).arriving).toBe(true);
        // The shape has arrived, the words are not quite sharp yet.
        expect(contentAt(ms, open).soft).toBeGreaterThan(0.2);
        expect(contentAt(ms + SHARPEN_MS, open)).toMatchObject({
            alpha: 1,
            soft: 0,
            done: true,
        });
    });
});
