/* eslint-disable */
// @ts-nocheck
// Part of the new home (see engine.js, which starts the parts in order). Moved here unchanged from the single
// engine.js; behaviour, numbers and shaders are exactly as before.

import { REDUCE } from '../shared.js';

/**
 * Plays the logo's forming sequence. Every moving part is its own layer and only its
 * position and opacity animate, so the graphics chip does the work and it stays smooth.
 * When it ends the layers are swapped for the finished drawing. Returns a cleanup function.
 */
export function initLogoIntro(icon) {
    const mark = icon.querySelector('.oc-mark');
    const done = () => {
        icon.classList.remove('oc-forming');
        stage.remove();
    };
    const stage = document.createElement('div');
    stage.className = 'oc-stage';
    if (!mark || !icon.animate || REDUCE) {
        done();
        return () => {};
    }

    const NS = 'http://www.w3.org/2000/svg';
    const el = (cls, parent = stage) => {
        const node = document.createElement('div');
        node.className = cls;
        parent.appendChild(node);
        return node;
    };
    // a layer holding copies of parts of the mark (they share its gradients and masks)
    const layer = (parent, ...parts) => {
        const svg = document.createElementNS(NS, 'svg');
        svg.setAttribute('viewBox', mark.getAttribute('viewBox'));
        svg.setAttribute('class', 'oc-layer');
        svg.setAttribute('aria-hidden', 'true');
        parts.forEach((part) => {
            const copy = part.cloneNode(true);
            [copy, ...copy.querySelectorAll('[class]')].forEach((n) =>
                n.removeAttribute('class'),
            );
            svg.appendChild(copy);
        });
        parent.appendChild(svg);
        return svg;
    };
    const running = [];
    const play = (
        node,
        frames,
        seconds,
        delay,
        easing = 'ease',
        fill = 'both',
    ) => {
        const a = node.animate(frames, {
            duration: seconds * 1000,
            delay: delay * 1000,
            easing,
            fill,
        });
        running.push(a);
        return a;
    };
    const settle = 'cubic-bezier(.16, 1, .3, 1)';
    // percentages of the mark's box for a point given in its own drawing units
    const px = (x) => (x - 23) / 13.58,
        py = (y) => (y - 24) / 13.58;

    const cone = mark.querySelector('.oc-cone');
    const [fill, rayTop, rayBottom] = cone.children; // fill group, upper edge, lower edge
    const [coneShape, coneDim] = fill.children;
    const ball = mark.querySelector('.oc-ball');
    const [sphere, sphereDim] = ball.children;

    // ring and crescent turn into place
    play(
        layer(stage, mark.querySelector('.oc-ring')),
        [
            { opacity: 0, transform: 'rotate(-150deg)' },
            { opacity: 1, transform: 'none' },
        ],
        1.26,
        0.15,
        settle,
    );
    play(
        layer(stage, mark.querySelector('.oc-crescent')),
        [
            { opacity: 0, transform: 'rotate(210deg)' },
            { opacity: 1, transform: 'none' },
        ],
        1.33,
        0.37,
        settle,
    );

    // core sphere pops, still dim
    const core = layer(stage, sphere, sphereDim);
    core.style.transformOrigin = `${px(830)}% ${py(687)}%`;
    play(
        core,
        [
            { opacity: 0, transform: 'scale(0)' },
            { opacity: 1, transform: 'none' },
        ],
        0.65,
        0.95,
        'cubic-bezier(.34, 1.56, .64, 1)',
    );

    // a window slides across to uncover its content, which counter-slides so it stays put
    const reveal = (seconds, delay, ...parts) => {
        const frame = el('oc-layer oc-window');
        const inside = el('oc-layer', frame);
        layer(inside, ...parts);
        const ease = 'cubic-bezier(.4, 0, .3, 1)';
        play(
            frame,
            [
                { transform: 'translateX(-95%)' },
                { transform: 'translateX(-31%)' },
            ],
            seconds,
            delay,
            ease,
        );
        play(
            inside,
            [
                { transform: 'translateX(95%)' },
                { transform: 'translateX(31%)' },
            ],
            seconds,
            delay,
            ease,
        );
    };
    // the dim cone fills in just behind the two edges
    reveal(0.62, 0.84, coneShape, coneDim);
    reveal(0.55, 0.72, rayTop.firstElementChild, rayBottom.firstElementChild);

    // two streaks of light lead the edges
    [
        [106, 388, 830, 672],
        [105, 1018, 830, 697],
    ].forEach(([x0, y0, x1, y1]) => {
        const carrier = el('oc-layer oc-carrier');
        const streak = el('oc-streak', carrier);
        streak.style.left = px(x0) + '%';
        streak.style.top = py(y0) + '%';
        streak.style.transform = `rotate(${Math.atan2(y1 - y0, x1 - x0)}rad)`;
        play(
            carrier,
            [
                { opacity: 1, transform: 'translate(0, 0)' },
                { opacity: 1, offset: 0.75 },
                {
                    opacity: 0,
                    transform: `translate(${(x1 - x0) / 13.58}%, ${(y1 - y0) / 13.58}%)`,
                },
            ],
            0.55,
            0.72,
            'cubic-bezier(.4, 0, .3, 1)',
            'none',
        );
    });

    // shimmer runs along the cone into the core
    const beam = el('oc-beam');
    play(
        el('oc-sweep', beam),
        [
            { opacity: 1, transform: 'translateX(0)' },
            { opacity: 1, offset: 0.8 },
            { opacity: 0, transform: 'translateX(385%)' },
        ],
        0.9,
        1.05,
        'cubic-bezier(.45, 0, .55, 1)',
        'none',
    );

    // the shimmer lights the centre: the bright version fades in over the dim one
    play(
        layer(
            stage,
            sphere,
            coneShape,
            rayTop.firstElementChild,
            rayBottom.firstElementChild,
        ),
        [{ opacity: 0 }, { opacity: 1 }],
        0.5,
        1.62,
        'ease-in-out',
    );
    const flash = layer(stage, mark.querySelector('.oc-glow'));
    flash.style.transformOrigin = `${px(830)}% ${py(686)}%`;
    const last = play(
        flash,
        [
            { opacity: 0, transform: 'scale(.2)' },
            { opacity: 1, transform: 'scale(1.7)', offset: 0.3 },
            { opacity: 0.2, transform: 'scale(.8)' },
        ],
        0.95,
        1.67,
        'ease-out',
    );

    icon.appendChild(stage);
    play(
        stage,
        [
            { opacity: 0, transform: 'scale(.72)' },
            { opacity: 1, offset: 0.6 },
            { opacity: 1, transform: 'none' },
        ],
        1.48,
        0.15,
        settle,
    );
    last.onfinish = done;

    return function destroy() {
        running.forEach((a) => a.cancel());
        done();
    };
}
