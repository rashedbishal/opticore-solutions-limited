/* eslint-disable */
// @ts-nocheck
// The reels' caption (used by initLogoReels in ./logoReels.js). Carried over unchanged from the single engine.js.

/**
 * The title and description of the reel under the pointer (or a touched reel), at the top left of the page:
 * bare text whose lines rise out from behind a mask with a soft blur. Moving to another reel (after a short
 * pause, so a pointer only passing over a reel does not make it flicker) the old text rises away as the new
 * text comes up; leaving the reels, the text rises away and is gone. Written with textContent only.
 */
export function createReelCaption(before) {
    const root = document.createElement('div');
    root.className = 'oc-caption';
    root.setAttribute('aria-live', 'polite');
    before.before(root);
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const EASE_IN = 'cubic-bezier(0.22, 1, 0.36, 1)',
        EASE_OUT = 'cubic-bezier(0.5, 0, 0.75, 0)';
    const PAUSE = 150; // ms the pointer must stay on a reel before its text shows
    let shownKey = -1,
        current = null,
        pendingKey = -2,
        pendingSince = 0;

    const line = (tag, className, text) => {
        const clip = document.createElement('div');
        clip.className = 'oc-cap-clip';
        const inner = document.createElement(tag);
        inner.className = className;
        inner.textContent = text;
        clip.appendChild(inner);
        return { clip, inner };
    };
    const make = (info) => {
        const item = document.createElement('div');
        item.className = 'oc-cap-item';
        item.lines = [];
        if (info.title) {
            const l = line('h2', 'oc-cap-title', info.title);
            item.append(l.clip);
            item.lines.push(l.inner);
        }
        if (info.description) {
            const l = line('p', 'oc-cap-desc', info.description);
            item.append(l.clip);
            item.lines.push(l.inner);
        }
        return item;
    };
    const play = (item, frames, options) =>
        item.lines.map((el, i) =>
            el.animate(frames, {
                ...options,
                delay: (options.delay || 0) + i * options.stagger,
                fill: 'both',
            }),
        );
    const enter = (item, delay) =>
        play(
            item,
            reduce
                ? [{ opacity: 0 }, { opacity: 1 }]
                : [
                      {
                          transform: 'translateY(105%)',
                          opacity: 0,
                          filter: 'blur(6px)',
                      },
                      {
                          transform: 'translateY(0)',
                          opacity: 1,
                          filter: 'blur(0)',
                      },
                  ],
            {
                duration: reduce ? 300 : 760,
                easing: EASE_IN,
                stagger: 110,
                delay,
            },
        );
    const leave = (item) => {
        const animations = play(
            item,
            reduce
                ? [{ opacity: 1 }, { opacity: 0 }]
                : [
                      {
                          transform: 'translateY(0)',
                          opacity: 1,
                          filter: 'blur(0)',
                      },
                      {
                          transform: 'translateY(-105%)',
                          opacity: 0,
                          filter: 'blur(4px)',
                      },
                  ],
            { duration: reduce ? 200 : 380, easing: EASE_OUT, stagger: 40 },
        );
        const last = animations[animations.length - 1];
        if (last) last.onfinish = () => item.remove();
        else item.remove();
    };
    const hide = () => {
        if (current) {
            leave(current);
            current = null;
        }
        shownKey = -1;
    };
    const show = (key, info) => {
        // (swapping: the new text starts a little after the old one has begun to rise away, so they barely overlap)
        const delay = current ? 140 : 0;
        if (current) leave(current);
        current = make(info);
        root.appendChild(current);
        enter(current, delay);
        shownKey = key;
    };
    return {
        // called every frame: key = which video is under the pointer (-1: none, or one without text), info = its text
        set(key, info) {
            if (key === shownKey) {
                pendingKey = -2;
                return;
            }
            if (key < 0) {
                pendingKey = -2;
                hide();
                return;
            }
            const now = performance.now();
            if (key !== pendingKey) {
                pendingKey = key;
                pendingSince = now;
                return;
            }
            if (now - pendingSince >= PAUSE) {
                show(key, info);
                pendingKey = -2;
            }
        },
        destroy() {
            root.remove();
        },
    };
}
