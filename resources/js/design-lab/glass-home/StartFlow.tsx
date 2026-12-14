import type { CSSProperties } from 'react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { glassInteractions } from '../glass-theme/react/components';
import { useGlassBody } from '../glass-theme/react/useGlassBody';

export type StartStep = 'button' | 'story';

/** The button's size. */
const BUTTON = { width: 320, height: 80 };

/** Corner radius of the body: a pill as a button. */
const RADIUS = 40;

/**
 * Motion. Forward: the button's own container grows, from where it stands,
 * to fill the whole page, unhurried. Back: it squeezes into a rounded square
 * at the centre, then settles into the pill, swelling a little first.
 */
export const EXPAND_MS = 1500;
const COLLAPSE_MS = 1150;
/** On its way back the button swells this far past its size, px a side. */
const OVERSHOOT = 8;
const EASE_OUT = 'cubic-bezier(0.22, 1, 0.36, 1)';
export const EASE_GROW = 'cubic-bezier(0.65, 0, 0.35, 1)';

interface Box {
    left: number;
    top: number;
    width: number;
    height: number;
}

const px = (box: Box): Keyframe => ({
    left: `${box.left}px`,
    top: `${box.top}px`,
    width: `${box.width}px`,
    height: `${box.height}px`,
});

interface StartFlowProps {
    /** The homepage has scrolled away from the hero: hide the button. */
    hidden: boolean;
    /** The services story is showing (this body has grown full-screen). */
    storyOpen: boolean;
    /** The story faded out: be a button again at once, without squeezing. */
    faded: boolean;
    onStep: (step: StartStep) => void;
}

/**
 * The Start flow: one jelly body that is first a button, then grows (as
 * the same body) to fill the screen and hands over to the services story.
 * While it travels it is fixed to the viewport; the button's slot keeps its
 * place on the page so nothing around it moves. Nothing is stored or sent.
 */
export function StartFlow({
    hidden,
    storyOpen,
    faded,
    onStep,
}: StartFlowProps) {
    const [step, setStep] = useState<StartStep>('button');
    // Fixed to the viewport while it is big (and while it travels).
    const [floating, setFloating] = useState(false);
    const slot = useRef<HTMLDivElement>(null);
    const host = useRef<HTMLDivElement>(null);
    const startButton = useRef<HTMLButtonElement>(null);
    const handle = useGlassBody(host, { label: 'START NOW', radius: RADIUS });
    const returnFocus = useRef(false);
    const pending = useRef<'expand' | 'collapse' | null>(null);
    // The finished grow animation, which holds the full-page size.
    const grown = useRef<Animation | null>(null);

    const go = (next: StartStep) => {
        pending.current = next === 'story' ? 'expand' : 'collapse';
        setFloating(true);
        setStep(next);
        onStep(next);
    };

    // Animate the fixed box between the slot and the whole page.
    useLayoutEffect(() => {
        const el = host.current;
        const direction = pending.current;
        pending.current = null;

        if (!el || !direction || !floating) {
            return;
        }

        const rect = slot.current?.getBoundingClientRect();
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const home: Box = rect
            ? {
                  left: rect.left,
                  top: rect.top,
                  width: rect.width,
                  height: rect.height,
              }
            : { left: vw / 2 - 160, top: vh / 2 - 40, ...BUTTON };
        const full: Box = { left: 0, top: 0, width: vw, height: vh };
        const calm = window.matchMedia(
            '(prefers-reduced-motion: reduce)',
        ).matches;

        if (calm) {
            if (direction === 'collapse') {
                setFloating(false);
            }

            return;
        }

        const frames: Keyframe[] =
            direction === 'expand'
                ? [px(home), px(full)]
                : [
                      px(full),
                      {
                          ...px({
                              left: vw / 2 - 110,
                              top: vh / 2 - 100,
                              width: 220,
                              height: 200,
                          }),
                          offset: 0.3,
                          easing: EASE_OUT,
                      },
                      {
                          ...px({
                              left: home.left - OVERSHOOT,
                              top: home.top - OVERSHOOT,
                              width: home.width + OVERSHOOT * 2,
                              height: home.height + OVERSHOOT * 2,
                          }),
                          offset: 0.86,
                          easing: 'ease-in-out',
                      },
                      px(home),
                  ];
        const animation = el.animate(frames, {
            duration: direction === 'expand' ? EXPAND_MS : COLLAPSE_MS,
            easing:
                direction === 'expand'
                    ? EASE_GROW
                    : 'cubic-bezier(0.45, 0, 0.55, 1)',
            // Stay at the end so the box doesn't flash back before the
            // state change below takes over.
            fill: 'forwards',
        });

        if (direction === 'expand') {
            grown.current = animation;

            return;
        }

        // Lit from inside while it squeezes back.
        handle.current?.setChanging(true);
        const previous = grown.current;
        grown.current = null;

        animation.onfinish = () => {
            // Both must go, or the grow animation's hold can come back
            // and leave the button full-page sized.
            previous?.cancel();
            handle.current?.setChanging(false);
            setFloating(false);
            animation.cancel();
        };
    }, [step, floating, handle]);

    useEffect(() => {
        // The label returns only as the button arrives.
        handle.current?.setLabelVisible(step === 'button' && !floating);

        if (step === 'button' && returnFocus.current) {
            returnFocus.current = false;
            startButton.current?.focus();
        }
    }, [step, floating, handle]);

    // While the story shows, the full-screen body melts away so you are
    // "inside" it; it re-forms when the story ends.
    useEffect(() => {
        if (step === 'story') {
            // Melt only once it has grown to fill the screen.
            const id = window.setTimeout(
                () => handle.current?.setVisible(false),
                EXPAND_MS - 200,
            );

            return () => window.clearTimeout(id);
        }

        handle.current?.setVisible(!hidden);
    }, [hidden, step, handle]);

    // After a fade the glass must not travel back from full screen.
    useEffect(() => {
        if (step === 'button' && !floating && faded) {
            handle.current?.snap();
        }
        // Only the return itself matters, not later changes to `faded`.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [step, floating]);

    // The story ended: shrink back into the button.
    useEffect(() => {
        if (!storyOpen && step === 'story') {
            returnFocus.current = true;

            if (!faded) {
                go('button');

                return;
            }

            grown.current?.cancel();
            grown.current = null;
            setFloating(false);
            setStep('button');
            onStep('button');
        }
        // go() is a fresh closure each render; only the story flag matters.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [storyOpen]);

    const expand = () => {
        // The tap plays first; the container grows as it drops.
        window.setTimeout(() => {
            handle.current?.setHovered(false);
            go('story');
        }, 350);
    };

    return (
        <div ref={slot} className="relative shrink-0" style={BUTTON}>
            <div
                ref={host}
                inert={hidden}
                className={`gl-body ${floating ? 'fixed z-10' : 'absolute inset-0'} ${hidden ? 'pointer-events-none' : 'pointer-events-auto'}`}
                style={{ '--gl-radius': `${RADIUS}px` } as CSSProperties}
            >
                {step === 'button' && (
                    <button
                        ref={startButton}
                        type="button"
                        className="gl-hit gl-drag absolute inset-0 rounded-full"
                        aria-expanded={false}
                        onClick={expand}
                        {...glassInteractions(handle)}
                    >
                        <span className="gl-label-dom">Start now</span>
                    </button>
                )}
            </div>
        </div>
    );
}
