/**
 * Scroll for full-screen, scroll-driven scenes. The page itself doesn't
 * scroll: wheel, touch and keys move a value instead, which eases toward
 * its target. A wrapping scroll loops forever; a clamped one stops at its
 * ends.
 */
export class VirtualScroll {
    /** Smoothed position, in units (1 unit = `length` px of scrolling). */
    value = 0;
    private target = 0;

    constructor(
        /** Pixels of scrolling per unit. */
        private readonly length: number,
        private readonly range: { min: number; max: number } | null = null,
    ) {}

    push(px: number) {
        this.target += px / this.length;

        if (this.range) {
            this.target = Math.min(
                this.range.max,
                Math.max(this.range.min, this.target),
            );
        }
    }

    /** Ease toward a position (e.g. after a name is entered). */
    goTo(value: number) {
        this.target = this.range
            ? Math.min(this.range.max, Math.max(this.range.min, value))
            : value;
    }

    /** Jump without easing. */
    set(value: number) {
        this.value = this.target = value;
    }

    /** Ease toward the target; `calm` (reduced motion) follows directly. */
    step(dt: number, calm: boolean) {
        const k = calm ? 1 : 1 - Math.exp(-dt * 6);
        this.value += (this.target - this.value) * k;

        if (Math.abs(this.target - this.value) < 1e-5) {
            this.value = this.target;
        }
    }

    /** Where the scroll is heading (for snapping decisions). */
    get destination() {
        return this.target;
    }
}

/** Elements whose own scrolling/inputs must not drive the scene. */
const OWN_SCROLL = '[data-no-scroll], input, textarea, select';

/**
 * Route wheel, touch and keyboard scrolling on the window to `onScroll`
 * (pixels, positive = down). Returns a cleanup function.
 */
export function bindScrollInput(onScroll: (px: number) => void) {
    let touchY: number | null = null;

    const ownsScroll = (target: EventTarget | null) =>
        target instanceof Element && target.closest(OWN_SCROLL) !== null;

    const onWheel = (e: WheelEvent) => {
        if (ownsScroll(e.target)) {
            return;
        }

        e.preventDefault();
        const unit =
            e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? window.innerHeight : 1;
        onScroll(e.deltaY * unit);
    };

    const onTouchStart = (e: TouchEvent) => {
        // Drags that start on a jelly body move the body, not the scene.
        const t = e.target;
        touchY =
            ownsScroll(t) || (t instanceof Element && t.closest('.gl-drag'))
                ? null
                : e.touches[0].clientY;
    };

    const onTouchMove = (e: TouchEvent) => {
        if (touchY === null) {
            return;
        }

        e.preventDefault();
        const y = e.touches[0].clientY;
        onScroll((touchY - y) * 2);
        touchY = y;
    };

    const onTouchEnd = () => {
        touchY = null;
    };

    const onKey = (e: KeyboardEvent) => {
        if (ownsScroll(e.target) || e.altKey || e.ctrlKey || e.metaKey) {
            return;
        }

        const page = window.innerHeight * 0.85;
        const onControl =
            e.target instanceof Element && e.target.closest('button, a');
        const amounts: Record<string, number> = {
            ArrowDown: 140,
            ArrowUp: -140,
            PageDown: page,
            PageUp: -page,
        };

        // Space activates a focused button; elsewhere it scrolls.
        if (e.key === ' ' && !onControl) {
            amounts[' '] = e.shiftKey ? -page : page;
        }

        const amount = amounts[e.key];

        if (amount !== undefined) {
            e.preventDefault();
            onScroll(amount);
        }
    };

    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: false });
    window.addEventListener('touchend', onTouchEnd);
    window.addEventListener('keydown', onKey);

    return () => {
        window.removeEventListener('wheel', onWheel);
        window.removeEventListener('touchstart', onTouchStart);
        window.removeEventListener('touchmove', onTouchMove);
        window.removeEventListener('touchend', onTouchEnd);
        window.removeEventListener('keydown', onKey);
    };
}
