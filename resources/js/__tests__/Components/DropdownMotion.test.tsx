import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import GlassSelect from '@/cms-glass/GlassSelect';

/**
 * How the dropdown opens and closes (the project lead's reference video, measured frame by frame): the panel grows out of
 * the middle of its field from a quarter of its size, fading in, in about a quarter of a second; closing is the same the
 * other way, in about a tenth. The panel's own look is not tested here.
 */
const sheet = () => document.querySelector<HTMLElement>('.gs-sheet');
const scaleOf = (el: HTMLElement) =>
    /scale\(([\d.]+)\)/.exec(el.style.transform)?.[1];

describe('dropdown motion', () => {
    beforeEach(() => {
        vi.useFakeTimers({
            toFake: [
                'requestAnimationFrame',
                'cancelAnimationFrame',
                'performance',
                'setTimeout',
                'clearTimeout',
            ],
        });
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    const open = () => {
        render(
            <GlassSelect aria-label="Role" value="a" onChange={() => {}}>
                <option value="a">Alpha</option>
                <option value="b">Beta</option>
            </GlassSelect>,
        );
        fireEvent.click(screen.getByRole('button', { name: 'Role' }));
    };

    it('starts small and clear, and is full size and still within half a second', () => {
        open();
        const el = sheet()!;
        expect(Number(scaleOf(el))).toBeCloseTo(0.25, 1);
        expect(Number(el.style.opacity)).toBe(0);

        act(() => {
            vi.advanceTimersByTime(80);
        });
        const mid = Number(scaleOf(el));
        expect(mid).toBeGreaterThan(0.25);
        expect(mid).toBeLessThan(1);

        act(() => {
            vi.advanceTimersByTime(500);
        });
        // settled: no leftover transform, blur or fade, so the panel is drawn exactly as it always was
        expect(el.style.transform).toBe('');
        expect(el.style.filter).toBe('');
        expect(Number(el.style.opacity)).toBe(1);
    });

    it('goes back into the field in well under a quarter of a second', () => {
        open();
        act(() => {
            vi.advanceTimersByTime(700);
        });
        fireEvent.click(screen.getByRole('button', { name: 'Role' }));

        act(() => {
            vi.advanceTimersByTime(40);
        });
        expect(sheet()).not.toBeNull();
        expect(Number(scaleOf(sheet()!))).toBeLessThan(0.75);

        act(() => {
            vi.advanceTimersByTime(200);
        });
        expect(sheet()).toBeNull();
    });
});
