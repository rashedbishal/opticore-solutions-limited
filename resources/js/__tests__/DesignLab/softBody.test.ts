import type { BodyInput } from '../../design-lab/glass-theme/physics/softBody';
import { describe, expect, it } from 'vitest';
import {
    PHYSICS_HZ,
    SoftBody,
} from '../../design-lab/glass-theme/physics/softBody';
import { DEFAULT_THEME } from '../../design-lab/glass-theme/tokens';

const { physics: base, drag, interaction } = DEFAULT_THEME;
const idle: BodyInput = {
    pressed: false,
    dragging: false,
    hovered: false,
    tappable: true,
};
const box = { cx: 0, cy: 0, w: 112, h: 44 };

function run(
    body: SoftBody,
    seconds: number,
    input = idle,
    target = box,
    physics = base,
    each?: () => void,
) {
    for (let i = 0; i < PHYSICS_HZ * seconds; i++) {
        body.step(
            target,
            input,
            { physics, drag, interaction, calm: false },
            1 / PHYSICS_HZ,
        );
        each?.();
    }
}

describe('SoftBody', () => {
    // The same firming the engine applies to content panels.
    const f = base.contentFirmness;
    const content = {
        ...base,
        stiffness: base.stiffness * f,
        damping: base.damping * f * 1.6,
    };

    it.each([
        ['button', base],
        ['content panel', content],
    ])('settles on its new size as a %s', (_name, physics) => {
        const body = new SoftBody({ cx: 0, cy: 0, w: 520, h: 200 });
        const target = { cx: 100, cy: 50, w: 440, h: 132 };

        run(body, 3, idle, target, physics);

        expect(body.size().w).toBeCloseTo(target.w, 0);
        expect(body.size().h).toBeCloseTo(target.h, 0);
        expect(body.cx.x).toBeCloseTo(target.cx, 0);
        expect(body.cy.x).toBeCloseTo(target.cy, 0);
    });

    it('lifts on a quick tap, dips below rest, then settles', () => {
        const body = new SoftBody(box);
        body.press();
        run(body, 0.1);
        expect(body.scale).toBeGreaterThan(1.17);
        expect(body.soft).toBeGreaterThan(0.8);

        let lowest = 1;
        run(body, 1.5, idle, box, base, () => {
            lowest = Math.min(lowest, body.scale);
        });

        expect(lowest).toBeLessThan(0.99);
        expect(body.scale).toBeCloseTo(1, 3);
        expect(body.soft).toBe(0);
    });

    it('stays lifted while held, and a wide body grows only a little', () => {
        const wide = { cx: 0, cy: 0, w: 400, h: 56 };
        const body = new SoftBody(wide);
        body.press();
        run(body, 2, { ...idle, pressed: true }, wide);

        expect(body.scale).toBeCloseTo(
            1 + (2 * interaction.tapMax) / wide.w,
            3,
        );
    });

    it('stretches along a drag, within its limit, and recovers', () => {
        const body = new SoftBody(box);
        const dragging = { ...idle, dragging: true };
        const far = { ...box, cx: 600 };
        let most = 0;
        run(body, 0.5, dragging, far, base, () => {
            most = Math.max(most, body.stretch(drag.stretch).x);
        });

        expect(most).toBeGreaterThan(0.1);
        expect(most).toBeLessThanOrEqual(drag.stretch + 1e-9);

        run(body, 3);
        expect(body.stretch(drag.stretch).x).toBeCloseTo(0, 3);
        expect(body.cx.x).toBeCloseTo(0, 0);
    });

    it('stretches a thumb with its own speed, but not when it drifts', () => {
        const most = (distance: number) => {
            const body = new SoftBody(box);
            let peak = 0;
            run(
                body,
                0.4,
                { ...idle, elastic: 1000 },
                { ...box, cx: distance },
                base,
                () => {
                    peak = Math.max(peak, body.stretch(drag.stretch).x);
                },
            );

            return peak;
        };

        expect(most(12)).toBeLessThan(0.005);
        expect(most(300)).toBeGreaterThan(0.08);
    });

    it('keeps a following thumb about half as far behind', () => {
        const trail = (follow?: number) => {
            const body = new SoftBody(box);
            const target = { ...box };

            // A steady drag of the element at 300 px/s.
            for (let i = 0; i < PHYSICS_HZ; i++) {
                target.cx += 300 / PHYSICS_HZ;
                body.step(
                    target,
                    { ...idle, follow },
                    { physics: base, drag, interaction, calm: false },
                    1 / PHYSICS_HZ,
                );
            }

            return (target.cx - body.cx.x) / 300;
        };

        expect(trail()).toBeGreaterThan(0.08);
        expect(trail(4)).toBeLessThan(0.055);
    });

    it('bounces past home along the way it came, only as a droplet', () => {
        const furthest = (droplet: boolean) => {
            const body = new SoftBody(box);
            const away = { ...box, cx: 200 };
            run(body, 1, { ...idle, dragging: true, droplet }, away);
            let past = 0;
            run(body, 1.5, { ...idle, droplet }, box, base, () => {
                past = Math.max(past, -body.cx.x);
            });

            expect(body.cx.x).toBeCloseTo(0, 0);
            expect(body.stretch(drag.stretch).x).toBeCloseTo(0, 2);

            return past;
        };

        expect(furthest(false)).toBeLessThan(1);
        expect(furthest(true)).toBeGreaterThan(25);
        expect(furthest(true)).toBeLessThan(60);
    });
});
