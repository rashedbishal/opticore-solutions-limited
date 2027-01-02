import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { isWeakPhone, watchFrameRate } from '../../new-home/lite.js';

// A computer is asked the same questions as a phone, but the answers that make it "weak" are different (lite.js).
function setup(opts: {
    cores?: number;
    memory?: number;
    chip?: string;
    coarse?: boolean;
}) {
    Object.defineProperty(navigator, 'hardwareConcurrency', {
        value: opts.cores ?? 8,
        configurable: true,
    });
    Object.defineProperty(navigator, 'deviceMemory', {
        value: opts.memory,
        configurable: true,
    });
    window.matchMedia = ((q: string) => ({
        matches: q.includes('coarse') ? !!opts.coarse : false,
    })) as never;
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
        (() => ({
            getExtension: (n: string) =>
                n === 'WEBGL_debug_renderer_info'
                    ? { UNMASKED_RENDERER_WEBGL: 1 }
                    : { loseContext: () => {} },
            getParameter: () => opts.chip ?? 'ANGLE (AMD, Radeon RX 580)',
            RENDERER: 2,
        })) as never,
    );
}

describe('weak computer detection', () => {
    beforeEach(() => {
        localStorage.clear();
        window.history.replaceState({}, '', '/');
    });
    afterEach(() => vi.restoreAllMocks());

    it('keeps the full version on a normal computer', () => {
        setup({ cores: 8, memory: 8 });
        expect(isWeakPhone()).toBe(false);
    });

    it.each([
        ['two cores', { cores: 2 }],
        ['4 GB of memory', { cores: 8, memory: 4 }],
        [
            'a software graphics chip',
            { cores: 8, chip: 'ANGLE (Google, SwiftShader)' },
        ],
    ])('gives the light version for %s', (_n, o) => {
        setup(o);
        expect(isWeakPhone()).toBe(true);
    });

    it('starts light for a computer an earlier visit found slow', () => {
        setup({ cores: 8, memory: 8 });
        localStorage.setItem('osl-lite', String(Date.now()));
        expect(isWeakPhone()).toBe(true);
    });
});

describe('frame timing while scrolling', () => {
    let frames: ((t: number) => void)[] = [];
    const reload = vi.fn();

    beforeEach(() => {
        localStorage.clear();
        window.history.replaceState({}, '', '/');
        setup({ cores: 8, memory: 8 });
        frames = [];
        vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
            frames.push(cb);

            return frames.length;
        });
        vi.spyOn(performance, 'now').mockReturnValue(0);
        Object.defineProperty(window, 'location', {
            value: { ...window.location, search: '', reload },
            configurable: true,
        });
        reload.mockClear();
    });
    afterEach(() => vi.restoreAllMocks());

    /** Plays `count` scrolling frames of `ms` each (a wheel tick just before every frame). */
    function scroll(count: number, ms: number, start = 1000) {
        let t = start;

        for (let i = 0; i < count; i++) {
            t += ms;
            vi.mocked(performance.now).mockReturnValue(t - 1);
            window.dispatchEvent(new Event('wheel'));
            frames.splice(0).forEach((f) => f(t));
        }
    }

    it('remembers and restarts a computer whose scrolling is slow', () => {
        const stop = watchFrameRate();
        frames.splice(0).forEach((f) => f(1000)); // the first frame only starts the clock
        scroll(90, 60);
        expect(localStorage.getItem('osl-lite')).not.toBeNull();
        expect(reload).toHaveBeenCalledOnce();
        stop();
    });

    it('restarts a computer that freezes while scrolling', () => {
        const stop = watchFrameRate();
        frames.splice(0).forEach((f) => f(1000));
        let t = 1000;

        for (let i = 0; i < 90; i++) {
            const ms = i % 15 === 0 ? 150 : 8;
            t += ms;
            vi.mocked(performance.now).mockReturnValue(t - 1);
            window.dispatchEvent(new Event('wheel'));
            frames.splice(0).forEach((f) => f(t));
        }

        expect(reload).toHaveBeenCalledOnce();
        stop();
    });

    it('leaves a fast computer alone, even with one hitch', () => {
        const stop = watchFrameRate();
        frames.splice(0).forEach((f) => f(1000));
        scroll(40, 8.3);
        scroll(1, 200, 1400);
        scroll(49, 8.3, 1700);
        expect(reload).not.toHaveBeenCalled();
        expect(localStorage.getItem('osl-lite')).toBeNull();
        stop();
    });

    it('does not time frames while the page is not being scrolled', () => {
        const stop = watchFrameRate();
        let t = 1000;

        for (let i = 0; i < 200; i++) {
            t += 100;
            frames.splice(0).forEach((f) => f(t));
        }

        expect(reload).not.toHaveBeenCalled();
        stop();
    });
});
