import '../glass-theme/glass-theme.css';

import type { CSSProperties, FormEvent, KeyboardEvent } from 'react';
import { useEffect, useRef, useState } from 'react';
import { GlassField, glassInteractions } from '../glass-theme/react/components';
import { GlassStage } from '../glass-theme/react/GlassStage';
import { TuningPanel } from '../glass-theme/react/TuningPanel';
import { useGlassBody } from '../glass-theme/react/useGlassBody';

/** Delay between the press and the expansion, so the ripple reads first (ms). */
const EXPAND_DELAY = 180;

type Step = 'button' | 'name' | 'greeting';

/** Box sizes per step, CSS px. The glass springs between them. */
const SIZES: Record<Step, { width: string; height: number }> = {
    button: { width: '320px', height: 80 },
    name: { width: 'min(460px, calc(100vw - 32px))', height: 196 },
    greeting: { width: 'min(460px, calc(100vw - 32px))', height: 128 },
};

/** Corner radius of the host body: a pill as a button, a soft card when open. */
const RADIUS = 40;

/**
 * The Start flow: one glass body that is first a button, then grows (as
 * the same body, conserving its liquid) into a container asking for the
 * visitor's name. Nothing is stored or sent: the greeting is local only.
 */
function StartFlow() {
    const [step, setStep] = useState<Step>('button');
    const [name, setName] = useState('');
    const [greeted, setGreeted] = useState('');
    const host = useRef<HTMLDivElement>(null);
    const startButton = useRef<HTMLButtonElement>(null);
    const handle = useGlassBody(host, { label: 'START NOW', radius: RADIUS });
    const returnFocus = useRef(false);

    useEffect(() => {
        handle.current?.setLabelVisible(step === 'button');

        if (step === 'button' && returnFocus.current) {
            returnFocus.current = false;
            startButton.current?.focus();
        }
    }, [step, handle]);

    const expand = () => {
        // The button leaves the DOM; clear its hover/press on the glass.
        window.setTimeout(() => {
            handle.current?.setHovered(false);
            handle.current?.release();
            setStep('name');
        }, EXPAND_DELAY);
    };

    const submit = (e: FormEvent) => {
        e.preventDefault();
        const trimmed = name.trim();

        if (!trimmed) {
            return;
        }

        setGreeted(trimmed);
        setStep('greeting');
    };

    // PROVISIONAL (not in the brief): Escape collapses back to the button.
    const onKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape' && step !== 'button') {
            returnFocus.current = true;
            setName('');
            setStep('button');
        }
    };

    const size = SIZES[step];

    return (
        <div
            ref={host}
            onKeyDown={onKeyDown}
            className="gl-body absolute bottom-[9vh] left-1/2 -translate-x-1/2"
            style={
                {
                    width: size.width,
                    height: size.height,
                    '--gl-radius': `${RADIUS}px`,
                } as CSSProperties
            }
        >
            {step === 'button' && (
                <button
                    ref={startButton}
                    type="button"
                    className="gl-hit absolute inset-0 rounded-full"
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

            {step === 'greeting' && (
                <p
                    className="gl-reveal flex h-full items-center justify-center px-7 text-center text-[22px] font-medium text-(--gl-ink-active)"
                    role="status"
                >
                    Nice to meet you, {greeted}.
                </p>
            )}
        </div>
    );
}

export default function HomeDemo() {
    return (
        <GlassStage>
            <main className="relative h-dvh overflow-hidden">
                {/* PLACEHOLDER logo: the current mark, until the new purplish logo arrives. */}
                <img
                    src="/images/logo/logo.svg"
                    alt="Opticore Solutions"
                    className="absolute top-7 left-1/2 h-10 w-auto -translate-x-1/2"
                />

                {/* PLACEHOLDER headline copy. */}
                <h1 className="absolute top-[30%] left-1/2 w-full max-w-4xl -translate-x-1/2 -translate-y-1/2 px-4 text-center text-[clamp(40px,6vw,84px)] leading-[1.05] font-semibold tracking-[-0.03em] text-(--gl-ink-active)">
                    Clarity, in motion.
                </h1>

                <StartFlow />
            </main>
            <TuningPanel />
        </GlassStage>
    );
}
