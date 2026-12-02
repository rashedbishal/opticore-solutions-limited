import type { CSSProperties, FormEvent, KeyboardEvent } from 'react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { GlassField, glassInteractions } from '../glass-theme/react/components';
import { useGlassBody } from '../glass-theme/react/useGlassBody';

export type StartStep = 'button' | 'name' | 'story';

/** Box sizes per step. The jelly springs between them. */
const SIZES: Record<StartStep, CSSProperties> = {
    button: { width: '320px', height: '80px' },
    name: { width: 'min(460px, calc(100vw - 32px))', height: '196px' },
    story: { width: '100vw', height: '100dvh' },
};

/** Corner radius of the body: a pill as a button, a soft card when open. */
const RADIUS = 40;

/**
 * Motion, adopted from the liquid-glass demo's panel moves: shrink into a
 * droplet first, then spring open; closing squeezes into a rounded square,
 * then settles into the pill. Durations are deliberately unhurried.
 */
const DROPLET = 112;
const EXPAND = { pause: 0.3, duration: 1500 };
const COLLAPSE = { duration: 1150 };
const EASE_OUT = 'cubic-bezier(0.22, 1, 0.36, 1)';

interface StartFlowProps {
    /** The homepage has scrolled away from the hero: hide the button. */
    hidden: boolean;
    /** Bump to open the name step from elsewhere (e.g. a project's CTA). */
    openRequest: number;
    /** The services story is showing (this body has grown full-screen). */
    storyOpen: boolean;
    onStep: (step: StartStep) => void;
    onName: (name: string) => void;
}

/**
 * The Start flow: one jelly body that is first a button, then grows (as
 * the same body) into a container asking for the visitor's name, then
 * fills the screen and hands over to the services story. Nothing is
 * stored or sent.
 */
export function StartFlow({
    hidden,
    openRequest,
    storyOpen,
    onStep,
    onName,
}: StartFlowProps) {
    const [step, setStep] = useState<StartStep>('button');
    const [name, setName] = useState('');
    const host = useRef<HTMLDivElement>(null);
    const startButton = useRef<HTMLButtonElement>(null);
    const handle = useGlassBody(host, { label: 'START NOW', radius: RADIUS });
    const returnFocus = useRef(false);
    const previous = useRef<{ w: number; h: number; from: StartStep } | null>(
        null,
    );

    const go = (next: StartStep) => {
        const el = host.current;

        if (el) {
            // offsetWidth ignores the jelly's own transform: the layout size.
            previous.current = {
                w: el.offsetWidth,
                h: el.offsetHeight,
                from: step,
            };
        }

        setStep(next);
        onStep(next);
    };

    // Animate the layout box between steps. The column around it is
    // centred, so the logo and headline glide to stay centred too.
    useLayoutEffect(() => {
        const el = host.current;
        const prev = previous.current;
        previous.current = null;

        if (!el || !prev) {
            return;
        }

        const w = el.offsetWidth;
        const h = el.offsetHeight;
        const calm = window.matchMedia(
            '(prefers-reduced-motion: reduce)',
        ).matches;

        if (calm) {
            return;
        }

        const frames: Keyframe[] =
            prev.from === 'button' && step !== 'button'
                ? [
                      { width: `${prev.w}px`, height: `${prev.h}px` },
                      {
                          width: `${DROPLET}px`,
                          height: `${DROPLET}px`,
                          offset: EXPAND.pause,
                          easing: EASE_OUT,
                      },
                      { width: `${w}px`, height: `${h}px` },
                  ]
                : step === 'button'
                  ? [
                        { width: `${prev.w}px`, height: `${prev.h}px` },
                        {
                            width: `${Math.min(prev.w, 220)}px`,
                            height: `${Math.min(prev.h, 200)}px`,
                            offset: 0.3,
                            easing: EASE_OUT,
                        },
                        { width: `${w}px`, height: `${h}px` },
                    ]
                  : [
                        { width: `${prev.w}px`, height: `${prev.h}px` },
                        { width: `${w}px`, height: `${h}px` },
                    ];

        el.animate(frames, {
            duration: step === 'button' ? COLLAPSE.duration : EXPAND.duration,
            easing: 'cubic-bezier(0.45, 0, 0.55, 1)',
        });
    }, [step]);

    useEffect(() => {
        handle.current?.setLabelVisible(step === 'button');

        if (step === 'button' && returnFocus.current) {
            returnFocus.current = false;
            startButton.current?.focus();
        }
    }, [step, handle]);

    // While the story shows, the full-screen body melts away so you are
    // "inside" it; it re-forms when the story ends.
    useEffect(() => {
        if (step === 'story') {
            // Melt only once it has grown to fill the screen.
            const id = window.setTimeout(
                () => handle.current?.setVisible(false),
                EXPAND.duration - 200,
            );

            return () => window.clearTimeout(id);
        }

        handle.current?.setVisible(!hidden);
    }, [hidden, step, handle]);

    // The story ended: shrink back into the button.
    useEffect(() => {
        if (!storyOpen && step === 'story') {
            returnFocus.current = true;
            setName('');
            go('button');
        }
        // go() is a fresh closure each render; only the story flag matters.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [storyOpen]);

    // Opened from elsewhere (a project's call to action).
    useEffect(() => {
        if (openRequest > 0 && step === 'button') {
            go('name');
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [openRequest]);

    const collapse = () => {
        returnFocus.current = true;
        setName('');
        go('button');
    };

    // Clicking anywhere outside the open container closes it.
    useEffect(() => {
        if (step !== 'name') {
            return;
        }

        const onDown = (e: PointerEvent) => {
            const target = e.target as Element | null;

            if (
                target &&
                !host.current?.contains(target) &&
                !target.closest('[data-no-scroll]')
            ) {
                returnFocus.current = false;
                setName('');
                go('button');
            }
        };

        document.addEventListener('pointerdown', onDown);

        return () => document.removeEventListener('pointerdown', onDown);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [step]);

    const expand = () => {
        // A short beat so the press reads before the jelly morphs.
        window.setTimeout(() => {
            handle.current?.setHovered(false);
            go('name');
        }, 160);
    };

    const submit = (e: FormEvent) => {
        e.preventDefault();
        const trimmed = name.trim();

        if (!trimmed) {
            return;
        }

        onName(trimmed);
        go('story');
    };

    const onKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape' && step === 'name') {
            collapse();
        }
    };

    return (
        <div
            ref={host}
            onKeyDown={onKeyDown}
            inert={hidden}
            className={`gl-body relative shrink-0 ${hidden ? 'pointer-events-none' : 'pointer-events-auto'}`}
            style={
                {
                    ...SIZES[step],
                    '--gl-radius': `${RADIUS}px`,
                } as CSSProperties
            }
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

            {step === 'name' && (
                <form
                    onSubmit={submit}
                    className="gl-reveal flex h-full flex-col justify-center gap-4 px-7"
                    style={{ animationDelay: '900ms' }}
                >
                    <label
                        htmlFor="start-name"
                        className="text-[17px] font-medium text-(--gl-ink)"
                    >
                        Enter your name
                    </label>
                    <GlassField
                        id="start-name"
                        className="h-14"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        autoComplete="given-name"
                        enterKeyHint="go"
                        autoFocus
                        placeholder="Your name"
                    />
                </form>
            )}
        </div>
    );
}
