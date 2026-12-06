import type { StoryShared } from './StoryShared';
import type { LayerSource } from '../../glass-theme/renderer/GlassEngine';
import type { FormEvent } from 'react';
import { useEffect, useRef, useState } from 'react';
import {
    GlassButton,
    GlassField,
    GlassPanel,
} from '../../glass-theme/react/components';
import { useGlassEngine } from '../../glass-theme/react/GlassStage';
import { glassTheme } from '../../glass-theme/tokens';
import { SERVICES } from '../content';
import { bindScrollInput, VirtualScroll } from '../scroll';
import { drawSales, drawServiceArt } from './storyArt';

/** Scrolling (px) for the whole story. */
const STORY_LENGTH = 11000;

/** The tree-growing video (an all-keyframe copy, so it scrubs both ways). */
const TREE_VIDEO = '/design-lab/tree-grow.mp4';

/**
 * The story's timeline, as fractions of its scroll:
 * logo + greeting + name field → the logo loosens into a cloud while cards
 * fly past, then re-forms → "Services" → each service in turn → "Make your
 * sales grow" (the circle grows, the tree video plays) → reverses → back to
 * the homepage.
 */
const T = {
    greetOut: [0.02, 0.05],
    /** Flight of the cards; the logo loosens and re-forms across it. */
    flight: [0.04, 0.22],
    logoOut: [0.22, 0.26],
    titleIn: [0.25, 0.29],
    titleOut: [0.31, 0.35],
    services: [0.33, 0.76],
    salesIn: [0.76, 0.79],
    grow: [0.79, 0.88],
    reverse: [0.91, 0.985],
    exit: 0.995,
} as const;

/** The parts of the timeline the homepage's tiles follow. */
export const FLIGHT = T.flight;
export const LOGO_OUT = T.logoOut;

function ramp(x: number, [a, b]: readonly [number, number]) {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));

    return t * t * (3 - 2 * t);
}

function rgbOf(hex: string) {
    const v = parseInt(hex.replace('#', ''), 16);

    return `${(v >> 16) & 255} ${(v >> 8) & 255} ${v & 255}`;
}

interface ServicesStoryProps {
    shared: StoryShared;
    /** Width / height of the logo, for its slot. */
    logoAspect: number;
    /** The story finished (or was closed): return to the homepage. */
    onExit: () => void;
}

/**
 * Full-screen, scroll-driven services story shown after the visitor enters
 * their name. Text is real DOM; line art and the seedling are drawn into
 * the scene behind the jelly, so the cards bend and blur them.
 */
export function ServicesStory({
    shared,
    logoAspect,
    onExit,
}: ServicesStoryProps) {
    const engine = useGlassEngine();
    const greetRef = useRef<HTMLDivElement>(null);
    const titleRef = useRef<HTMLHeadingElement>(null);
    const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
    const salesRef = useRef<HTMLDivElement>(null);
    const salesLeft = useRef<HTMLSpanElement>(null);
    const salesRight = useRef<HTMLSpanElement>(null);
    const openingRef = useRef<HTMLDivElement>(null);
    const nameInput = useRef<HTMLInputElement>(null);
    const scrollRef = useRef<VirtualScroll | null>(null);
    const [name, setName] = useState('');
    const [draft, setDraft] = useState('');
    const [openingShown, setOpeningShown] = useState(true);
    // The name field appears last, after the container has grown and the
    // logo and greeting have formed.
    const [fieldReady, setFieldReady] = useState(false);
    // Only the cards on (or near) the screen are glass bodies: the engine
    // draws a limited number at once.
    const [cardMask, setCardMask] = useState(0);
    const hintRef = useRef<HTMLParagraphElement>(null);
    const exitRef = useRef(onExit);

    useEffect(() => {
        const id = window.setTimeout(() => setFieldReady(true), 3200);

        return () => window.clearTimeout(id);
    }, []);

    useEffect(() => {
        exitRef.current = onExit;
    }, [onExit]);

    useEffect(() => {
        const scroll = new VirtualScroll(STORY_LENGTH, { min: 0, max: 1 });
        scrollRef.current = scroll;
        shared.onRestart(() => {
            scroll.goTo(0);
            nameInput.current?.focus();
        });

        // The tree video: scrubbed by scroll, never played.
        const video = document.createElement('video');
        video.muted = true;
        video.playsInline = true;
        video.preload = 'auto';
        video.addEventListener('loadeddata', () => {
            video.dataset.ready = '1';
        });
        // Loaded whole as a blob: seeking then works on any server, even one
        // that doesn't answer range requests.
        let videoUrl: string | null = null;
        let disposed = false;
        fetch(TREE_VIDEO)
            .then((response) => response.blob())
            .then((blob) => {
                if (!disposed) {
                    videoUrl = URL.createObjectURL(blob);
                    video.src = videoUrl;
                }
            })
            .catch((error: unknown) => {
                console.warn('[story] could not load the tree video', error);
            });
        const canvas = document.createElement('canvas');
        const layer: LayerSource = { canvas, dirty: true };
        const ctx = canvas.getContext('2d');
        let time = 0;
        let exited = false;
        engine.setLayer(layer);

        const unbind = bindScrollInput((px) => {
            if (!shared.paused) {
                scroll.push(px);
            }
        });
        let opening = true;
        let maskNow = 0;

        const unframe = engine.onFrame((dt) => {
            const calm = engine.isCalm();
            time += dt;
            scroll.step(dt, calm);
            const p = scroll.value;
            shared.setProgress(p);

            if (p >= T.exit && !exited) {
                exited = true;
                exitRef.current();
            }

            const w = window.innerWidth;
            const h = window.innerHeight;
            const wide = w >= 768;
            const theme = glassTheme.get();
            const palette = theme.palette[theme.mode];

            /* DOM -------------------------------------------------------- */
            const greet = greetRef.current;

            if (greet) {
                const o = 1 - ramp(p, T.greetOut);
                greet.style.opacity = String(o);
                greet.style.transform = `translateY(${(-(1 - o) * 60).toFixed(1)}px)`;
                greet.inert = o < 0.6;
            }

            // The name container exists only in the opening scene.
            const nowOpening = p < T.greetOut[1];

            if (nowOpening !== opening) {
                opening = nowOpening;
                setOpeningShown(nowOpening);
            }

            const title = titleRef.current;

            if (title) {
                const o = ramp(p, T.titleIn) * (1 - ramp(p, T.titleOut));
                title.style.opacity = String(o);
                title.style.transform = `scale(${0.92 + 0.08 * o})`;
            }

            const [s0, s1] = T.services;
            const segment = (s1 - s0) / SERVICES.length;
            let activeArt = -1;
            let activeU = 0;
            let artAlpha = 0;

            let mask = 0;

            cardRefs.current.forEach((card, i) => {
                if (!card) {
                    return;
                }

                const u = (p - s0 - i * segment) / segment;
                // Enter from below, hold, leave upward.
                const enter = ramp(u, [0, 0.22]);
                const leave = ramp(u, [0.82, 1]);
                const y = (1 - enter) * h * 0.85 - leave * h * 0.85;
                const shown = u > -0.05 && u < 1.05;
                card.style.visibility = shown ? 'visible' : 'hidden';
                mask |= shown ? 1 << i : 0;
                card.style.transform = wide
                    ? `translate3d(0, calc(-50% + ${y.toFixed(1)}px), 0)`
                    : `translate3d(0, ${y.toFixed(1)}px, 0)`;
                card.inert = !(u > 0.15 && u < 0.85);

                if (u >= 0 && u <= 1) {
                    activeArt = i;
                    activeU = u;
                    artAlpha = enter * (1 - leave);
                }
            });

            if (mask !== maskNow) {
                maskNow = mask;
                setCardMask(mask);
            }

            const salesIn = ramp(p, T.salesIn);
            const grow = ramp(p, T.grow) * (1 - ramp(p, T.reverse));
            // The circle grows a little and then holds (it never zooms to fill
            // the screen): about 60% of the screen's height across.
            const maxRadius = Math.min(h * 0.3, w * 0.3);
            const radius =
                salesIn > 0 ? 70 * salesIn + (maxRadius - 70) * grow : 0;
            const sales = salesRef.current;

            if (sales) {
                const out = 1 - ramp(p, [0.96, 0.99]);
                sales.style.opacity = String(salesIn * out);
                // "Make your" slides in from the left, "sales grow" from the
                // right (and back out the same way on the reverse). On a
                // narrow screen they sit above and below the circle and
                // slide from the top and bottom instead.
                const away = (1 - salesIn * out) * (wide ? w : h) * 0.6;
                const axis = wide ? 'X' : 'Y';

                if (salesLeft.current) {
                    salesLeft.current.style.transform = `translate${axis}(${(-away).toFixed(1)}px)`;
                }

                if (salesRight.current) {
                    salesRight.current.style.transform = `translate${axis}(${away.toFixed(1)}px)`;
                }
            }

            if (hintRef.current) {
                hintRef.current.style.opacity = String(
                    1 - ramp(p, [0.02, 0.06]),
                );
            }

            /* Canvas layer ---------------------------------------------- */
            const scale = Math.min(window.devicePixelRatio || 1, 1.5);
            const cw = Math.round(w * scale);
            const ch = Math.round(h * scale);

            if (!ctx) {
                return;
            }

            if (canvas.width !== cw || canvas.height !== ch) {
                canvas.width = cw;
                canvas.height = ch;
            }

            ctx.setTransform(scale, 0, 0, scale, 0, 0);
            ctx.clearRect(0, 0, w, h);

            if (activeArt >= 0 && artAlpha > 0.01) {
                drawServiceArt(SERVICES[activeArt].art, {
                    ctx,
                    cx: wide ? w * 0.3 : w / 2,
                    cy: wide ? h / 2 : h * 0.3,
                    size: Math.min(wide ? w * 0.24 : w * 0.42, h * 0.36),
                    u: activeU,
                    alpha: artAlpha,
                    time: calm ? 0 : time,
                    ink: rgbOf(palette.inkActive),
                    accent: rgbOf(palette.liquid[1]),
                });
            }

            // The video plays through the grown circle and runs back on the
            // reverse.
            const playhead =
                ramp(p, [T.grow[0], T.reverse[0]]) * (1 - ramp(p, T.reverse));

            if (
                Number.isFinite(video.duration) &&
                video.duration > 0 &&
                radius > 0.5
            ) {
                const target = playhead * (video.duration - 0.05);

                if (Math.abs(video.currentTime - target) > 0.02) {
                    video.currentTime = target;
                }
            }

            drawSales({ ctx, width: w, height: h, radius, video });

            layer.dirty = true;
        });

        return () => {
            unframe();
            unbind();
            engine.setLayer(null);
            disposed = true;
            video.removeAttribute('src');
            video.load();

            if (videoUrl) {
                URL.revokeObjectURL(videoUrl);
            }

            scrollRef.current = null;
        };
    }, [engine, shared]);

    const submitName = (e: FormEvent) => {
        e.preventDefault();
        const trimmed = draft.trim();

        if (!trimmed) {
            return;
        }

        setName(trimmed);
        // Let the personal greeting land, then carry on into the story.
        window.setTimeout(() => scrollRef.current?.goTo(0.1), 1100);
    };

    return (
        <section
            aria-label="Our services"
            className="absolute inset-0 overflow-hidden"
        >
            <div
                className="gl-reveal absolute top-4 left-4 z-10"
                style={{ animationDelay: '1800ms' }}
            >
                <GlassButton
                    label="Close"
                    onClick={onExit}
                    className="h-11 w-28"
                />
            </div>

            {/* Opening scene: the logo (tiles are drawn into its slot), a
                greeting, and an optional name. Scrolling carries on without
                a name. */}
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-[2.5vh] px-4 text-center">
                <div
                    ref={(el) => {
                        shared.setSlot(el);
                    }}
                    aria-hidden="true"
                    className="shrink-0"
                    style={{
                        height: 'clamp(150px, 32vh, 360px)',
                        aspectRatio: String(logoAspect),
                    }}
                />
                <div
                    className="gl-reveal shrink-0"
                    style={{ animationDelay: '2600ms' }}
                >
                    <div ref={greetRef}>
                        <p className="text-[clamp(28px,4vw,52px)] leading-tight font-semibold tracking-[-0.02em] text-(--gl-ink-active)">
                            {name ? `Nice to meet you, ${name}.` : 'Welcome.'}
                        </p>
                        <p className="mt-2 text-[clamp(17px,1.6vw,22px)] text-(--gl-ink)">
                            Here’s how we can help.
                        </p>
                    </div>
                </div>
                <div
                    ref={openingRef}
                    className="pointer-events-auto h-[132px] w-[min(440px,100%)] shrink-0"
                >
                    {openingShown && fieldReady && (
                        <form onSubmit={submitName}>
                            <GlassPanel
                                radius={32}
                                draggable={false}
                                className="flex flex-col gap-2 px-6 py-4 text-left"
                            >
                                <label
                                    htmlFor="story-name"
                                    className="text-[15px] font-medium text-(--gl-ink)"
                                >
                                    Your name (optional)
                                </label>
                                <GlassField
                                    id="story-name"
                                    inputRef={nameInput}
                                    className="h-14"
                                    value={draft}
                                    onChange={(e) => setDraft(e.target.value)}
                                    autoComplete="given-name"
                                    enterKeyHint="go"
                                    placeholder="Type it here, or just scroll"
                                />
                            </GlassPanel>
                        </form>
                    )}
                </div>
            </div>

            <h2
                ref={titleRef}
                className="absolute inset-x-0 top-1/2 -translate-y-1/2 text-center text-[clamp(64px,13vw,200px)] leading-none font-semibold tracking-[-0.04em] text-(--gl-ink-active) opacity-0"
            >
                Services
            </h2>

            {SERVICES.map((service, i) => (
                <div
                    key={service.title}
                    ref={(el) => {
                        cardRefs.current[i] = el;
                    }}
                    className="invisible absolute inset-x-4 bottom-[6vh] md:inset-x-auto md:top-1/2 md:right-[6vw] md:bottom-auto md:w-[min(520px,44vw)]"
                >
                    {(cardMask >> i) & 1 ? (
                        <GlassPanel radius={36} className="p-7 md:p-9">
                            <p className="text-sm font-medium tracking-[0.2em] text-(--gl-ink-muted)">
                                {String(i + 1).padStart(2, '0')} /{' '}
                                {String(SERVICES.length).padStart(2, '0')}
                            </p>
                            <h3 className="mt-3 text-[clamp(30px,3.4vw,48px)] leading-[1.05] font-semibold tracking-[-0.02em] text-(--gl-ink-active)">
                                {service.title}
                            </h3>
                            <p className="mt-4 text-[17px] leading-relaxed text-(--gl-ink)">
                                {service.summary}
                            </p>
                        </GlassPanel>
                    ) : null}
                </div>
            ))}

            <div
                ref={salesRef}
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-[4vw] inset-y-[14vh] flex flex-col items-center justify-between text-[clamp(30px,5vw,76px)] font-semibold tracking-[-0.03em] text-(--gl-ink-active) opacity-0 md:inset-y-0 md:flex-row"
            >
                <span ref={salesLeft}>Make your</span>
                <span ref={salesRight}>sales grow</span>
            </div>
            <p className="sr-only">Make your sales grow.</p>

            <p
                ref={hintRef}
                className="gl-reveal absolute inset-x-0 bottom-6 text-center text-sm text-(--gl-ink-muted)"
                style={{ animationDelay: '3600ms' }}
            >
                Scroll to continue
            </p>
        </section>
    );
}
