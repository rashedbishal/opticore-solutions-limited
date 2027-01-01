/**
 * Holds the drawings (art.tsx) still while there is something smoother to do: while the page scrolls, while the grid
 * is mostly out of sight, and while a card grows into its service or shrinks back. A drawing is repainted on every
 * frame, which cost a low-end phone about half its frames. The animations are paused one by one through the Web
 * Animations API: switching a style rule instead made the phone restyle every drawing at the start and end of each
 * swipe.
 */
import type { RefObject } from 'react';
import { useEffect, useRef } from 'react';

const REST = 200; // ms without scrolling

type Reason = 'scrolling' | 'unseen' | 'moving';

export function useStillArt(
    page: RefObject<HTMLElement | null>,
    grid: RefObject<HTMLElement | null>,
    open: boolean,
    turn: number,
) {
    const reasons = useRef(new Set<Reason>());
    const held = useRef(new Set<Animation>());
    const opened = useRef(open);
    // one stable object, so that effects may depend on it
    const control = useRef<{
        apply: () => void;
        set: (reason: Reason, on: boolean) => void;
    } | null>(null);

    control.current ??= {
        apply() {
            if (reasons.current.size) {
                const drawings =
                    page.current?.querySelectorAll('.osl-art') ?? [];

                for (const drawing of drawings) {
                    for (const animation of drawing.getAnimations?.({
                        subtree: true,
                    }) ?? []) {
                        if (animation.playState === 'running') {
                            animation.pause();
                            held.current.add(animation);
                        }
                    }
                }

                return;
            }

            for (const animation of held.current) {
                // one whose drawing has lost its turn meanwhile is gone: playing it would bring it back
                if (animation.playState !== 'paused') {
                    held.current.delete(animation);
                    continue;
                }

                // (behind an open service the grid's drawings stay still, as the style sheet has it)
                const target = (animation.effect as KeyframeEffect | null)
                    ?.target;

                if (!opened.current || !target?.closest('.osl-home')) {
                    animation.play();
                    held.current.delete(animation);
                }
            }
        },
        set(reason, on) {
            if (on) {
                reasons.current.add(reason);
            } else {
                reasons.current.delete(reason);
            }

            this.apply();
        },
    };

    // a new drawing takes its turn, or a service is opened or closed
    useEffect(() => {
        opened.current = open;
        control.current?.apply();
    }, [open, turn]);

    useEffect(() => {
        let rest = 0;
        const onScroll = () => {
            if (!reasons.current.has('scrolling')) {
                control.current?.set('scrolling', true);
            }

            window.clearTimeout(rest);
            rest = window.setTimeout(
                () => control.current?.set('scrolling', false),
                REST,
            );
        };
        const node = grid.current;
        const seen =
            node && window.IntersectionObserver
                ? new IntersectionObserver(
                      ([entry]) =>
                          control.current?.set(
                              'unseen',
                              entry.intersectionRect.height <
                                  Math.min(
                                      entry.boundingClientRect.height,
                                      window.innerHeight,
                                  ) /
                                      2,
                          ),
                      { threshold: [0, 0.25, 0.5, 0.75, 1] },
                  )
                : null;

        if (node) {
            seen?.observe(node);
        }

        window.addEventListener('scroll', onScroll, { passive: true });

        return () => {
            seen?.disconnect();
            window.removeEventListener('scroll', onScroll);
            window.clearTimeout(rest);
        };
    }, [grid]);

    /** Holds the drawings until this movement of the card has ended. */
    return useRef((movement: Animation) => {
        control.current?.set('moving', true);
        const done = () => control.current?.set('moving', false);
        void movement.finished?.then(done, done);
    }).current;
}
