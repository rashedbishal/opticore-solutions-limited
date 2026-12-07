import { describe, expect, it } from 'vitest';
import {
    PHYSICS_HZ,
    SoftBody,
} from '../../design-lab/glass-theme/physics/softBody';
import { DEFAULT_THEME } from '../../design-lab/glass-theme/tokens';

describe('SoftBody', () => {
    // The same firming the engine applies to content panels.
    const f = DEFAULT_THEME.physics.contentFirmness;
    const base = DEFAULT_THEME.physics;
    const content = {
        ...base,
        stiffness: base.stiffness * f,
        damping: base.damping * f * 1.6,
        rimStiffness: base.rimStiffness * f,
        rimDamping: base.rimDamping * f * 1.6,
    };

    it.each([
        ['button', base],
        ['content panel', content],
    ])('settles on its new size as a %s', (_name, physics) => {
        const body = new SoftBody({ cx: 0, cy: 0, w: 520, h: 200 });
        const target = { cx: 100, cy: 50, w: 440, h: 132 };

        for (let i = 0; i < PHYSICS_HZ * 3; i++) {
            body.step(
                target,
                { pressed: false, dragging: false, excitation: 0 },
                {
                    physics,
                    press: DEFAULT_THEME.press,
                    drag: DEFAULT_THEME.drag,
                    interaction: DEFAULT_THEME.interaction,
                    calm: false,
                },
                1 / PHYSICS_HZ,
            );
        }

        expect(body.size().w).toBeCloseTo(target.w, 0);
        expect(body.size().h).toBeCloseTo(target.h, 0);
        expect(body.cx.x).toBeCloseTo(target.cx, 0);
        expect(body.cy.x).toBeCloseTo(target.cy, 0);
    });
});
