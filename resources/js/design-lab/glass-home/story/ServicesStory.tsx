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
import { FLIGHT_PX } from '../galaxy/Galaxy';
import { bindScrollInput, VirtualScroll } from '../scroll';
import { drawSales, drawServiceArt } from './storyArt';

/** "Make your / sales grow": both copies share this layout exactly. */
const SALES_LAYER =
    'pointer-events-none absolute inset-x-[4vw] inset-y-[14vh] flex flex-col items-center justify-between text-[clamp(30px,5vw,76px)] font-semibold tracking-[-0.03em] whitespace-nowrap text-(--gl-ink-active) opacity-0 md:inset-y-0 md:flex-row';

/** The tree-growing video (an all-keyframe copy, so it scrubs both ways). */
const TREE_VIDEO = '/design-lab/tree-grow.mp4';

/** Scrolling for each service, and for its card to arrive and to leave. */
const SERVICE_PX = 2000;
const CARD_MOVE_PX = 250;

/** Scroll px at which the last of the logo's images has gone. */
const FLIGHT_END = 620 + FLIGHT_PX;
const SERVICES_FROM = FLIGHT_END + 800;
const SERVICES_TO = SERVICES_FROM + SERVICE_PX * SERVICES.length;
/** Scrolling (px) for the whole story. */
const STORY_LENGTH = SERVICES_TO + 4780;

/** After a name is entered: the wait, then a slow glide to just before the
 * logo's images start flying (so none are skipped). */
const ADVANCE_WAIT = 1.1;
const ADVANCE_TIME = 2;
const ADVANCE_TO = 600;

/** Seconds into the video at which the plant is fully grown (after that it
 * barely changes). Re-measure if the video changes. */
const TREE_GROWN = 8;
/** Where the plant reaches from the video's centre, as a share of its width
 * and of its height, and the room the words leave around it, px. */
const PLANT_X = 0.17;
const PLANT_Y = 0.22;
const PLANT_GAP = 24;

/** A stretch of the story given in scroll px, as fractions of the whole. */
function at(from: number, to: number) {
    return [from / STORY_LENGTH, to / STORY_LENGTH] as const;
}

/**
 * The story's timeline:
 * logo + greeting + name field → the logo glides to the centre and the
 * camera flies into it, its images passing until none are left →
 * "Services" → each service in turn
 * → "Make your sales grow" (the words close in while the circle grows and
 * opens to the whole screen, and the tree grows) → fades back to the
 * homepage.
 */
const T = {
    greetOut: at(100, 350),
    /** The logo moves from beside the greeting to the screen's centre. */
    glide: at(200, 600),
    /** The logo's images fly forward. */
    flight: at(620, FLIGHT_END),
    titleIn: at(FLIGHT_END - 40, FLIGHT_END + 360),
    titleOut: at(FLIGHT_END + 580, FLIGHT_END + 1020),
    services: at(SERVICES_FROM, SERVICES_TO),
    salesIn: at(SERVICES_TO, SERVICES_TO + 500),
    /** The circle and the video grow together. */
    grow: at(SERVICES_TO + 500, SERVICES_TO + 1980),
    /** The circle opens to the whole screen; the video keeps its size. */
    open: at(SERVICES_TO + 1980, SERVICES_TO + 3480),
    /** The plant grows and the words close in, until the screen is full. */
    tree: at(SERVICES_TO + 500, SERVICES_TO + 3480),
    /** After a hold, everything fades and the story ends. */
    fade: at(SERVICES_TO + 4080, STORY_LENGTH),
} as const;

/** The parts of the timeline the logo's tiles follow. */
export const FLIGHT = T.flight;
export const GLIDE = T.glide;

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
    /** Return to the homepage: closed, or faded out at the story's end. */
    onExit: (faded: boolean) => void;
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
    // A second copy of the words in the other colour, clipped to the circle.
    const salesOverRef = useRef<HTMLDivElement>(null);
    const openingRef = useRef<HTMLDivElement>(null);
    const nameInput = useRef<HTMLInputElement>(null);
    const scrollRef = useRef<VirtualScroll | null>(null);
    // The glide after Enter: seconds since, and where it started from.
    const advance = useRef<{ age: number; from: number | null } | null>(null);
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
    // On a narrow screen the project panel reaches under the Close button,
    // so the button steps aside while a panel is open.
    const [closeCovered, setCloseCovered] = useState(false);
    // Once the pale video is behind the Close button, its label turns dark.
    const [closeOnVideo, setCloseOnVideo] = useState(false);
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
        // Any scrolling of your own ends the glide for good.
        const stopAdvance = () => {
            advance.current = null;
        };
        window.addEventListener('wheel', stopAdvance, { passive: true });
        window.addEventListener('touchmove', stopAdvance, { passive: true });
        shared.onRestart(() => {
            stopAdvance();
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
        engine.setLayer(layer);

        // Escape leaves the story (an open project panel takes it first).
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && !shared.paused) {
                exitRef.current(false);
            }
        };
        window.addEventListener('keydown', onKey);

        const unbind = bindScrollInput((px) => {
            if (!shared.paused) {
                stopAdvance();
                scroll.push(px);
            }
        });
        let opening = true;
        let maskNow = 0;
        let coveredNow = false;
        let onVideoNow = false;
        let ended = false;

        const unframe = engine.onFrame((dt) => {
            const calm = engine.isCalm();
            time += dt;
            const gliding = advance.current;

            if (gliding) {
                gliding.age += dt;

                if (gliding.age >= ADVANCE_WAIT) {
                    gliding.from ??= scroll.destination;
                    const to = ADVANCE_TO / STORY_LENGTH;
                    const u = (gliding.age - ADVANCE_WAIT) / ADVANCE_TIME;

                    // Only ever forward.
                    if (u >= 1 || gliding.from >= to) {
                        advance.current = null;
                    }

                    if (gliding.from < to) {
                        scroll.goTo(
                            gliding.from +
                                (to - gliding.from) * ramp(u, [0, 1]),
                        );
                    }
                }
            }

            scroll.step(dt, calm);
            const p = scroll.value;
            shared.setProgress(p);

            const w = window.innerWidth;
            const h = window.innerHeight;
            const wide = w >= 768;
            const fade = Math.min(
                1,
                Math.max(0, (p - T.fade[0]) / (T.fade[1] - T.fade[0])),
            );

            if (fade > 0.995 && !ended) {
                ended = true;
                exitRef.current(true);
            }

            // The Close button is glass, so it leaves rather than fades.
            const covered = (shared.paused && !wide) || fade > 0.4;

            if (covered !== coveredNow) {
                coveredNow = covered;
                setCloseCovered(covered);
            }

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
                const move = CARD_MOVE_PX / SERVICE_PX;
                const enter = ramp(u, [0, move]);
                const leave = ramp(u, [1 - move, 1]);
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
            // First the circle and the video grow together to about 60% of
            // the screen's height; then only the circle goes on opening,
            // until it covers the screen. It stays that way.
            const maxRadius = Math.min(h * 0.3, w * 0.3);
            const videoRadius =
                salesIn > 0
                    ? 70 * salesIn + (maxRadius - 70) * ramp(p, T.grow)
                    : 0;
            const cover = Math.hypot(w, h) / 2 + 4;
            const radius = videoRadius + (cover - maxRadius) * ramp(p, T.open);
            const sales = salesRef.current;
            // The Close button's centre is 72px in and 90px down.
            const onVideo = radius >= Math.hypot(w / 2 - 72, h / 2 - 90);

            if (onVideo !== onVideoNow) {
                onVideoNow = onVideo;
                setCloseOnVideo(onVideo);
            }

            // The words slide in, then keep closing in until they are just
            // clear of the plant as the screen fills.
            const closing = ramp(p, T.tree);
            const videoHeight = maxRadius * 2;
            const clear = wide
                ? videoHeight * (16 / 9) * PLANT_X + PLANT_GAP
                : videoHeight * PLANT_Y + PLANT_GAP;
            const away = (1 - salesIn) * (wide ? w : h) * 0.6;
            const light = theme.mode === 'light';

            [sales, salesOverRef.current].forEach((layer, copy) => {
                if (!layer) {
                    return;
                }

                layer.style.opacity = String(salesIn * (1 - fade));

                Array.from(layer.children as HTMLCollectionOf<HTMLElement>)
                    // Left (or top) word first.
                    .forEach((word, i) => {
                        const side = i === 0 ? -1 : 1;
                        // The word's inner edge from the screen's centre,
                        // where the layout puts it (without transforms).
                        const start = wide
                            ? layer.offsetLeft + word.offsetLeft - w / 2
                            : layer.offsetTop + word.offsetTop - h / 2;
                        const length = wide
                            ? word.offsetWidth
                            : word.offsetHeight;
                        const inner = side * (i === 0 ? start + length : start);
                        const shift =
                            side *
                            (away - Math.max(0, inner - clear) * closing);
                        word.style.transform = `translate${wide ? 'X' : 'Y'}(${shift.toFixed(1)}px)`;
                    });

                if (copy === 1) {
                    // Only what the circle has passed over shows the other
                    // colour. Light mode: the dark mode's white, with a soft
                    // shadow so it reads on the pale video. Dark mode: the
                    // secondary colour.
                    layer.style.clipPath = `circle(${radius.toFixed(1)}px at 50% 50%)`;
                    layer.style.color = light
                        ? theme.palette.dark.inkActive
                        : palette.secondary;
                    layer.style.textShadow = light
                        ? '0 1px 3px rgb(0 0 0 / 0.35), 0 2px 24px rgb(0 0 0 / 0.45)'
                        : 'none';
                }
            });

            if (hintRef.current) {
                hintRef.current.style.opacity = String(
                    1 - ramp(p, at(220, 660)),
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

            // The plant grows at an even pace and is grown as the screen fills.
            const playhead = Math.min(
                1,
                Math.max(0, (p - T.tree[0]) / (T.tree[1] - T.tree[0])),
            );

            if (
                Number.isFinite(video.duration) &&
                video.duration > 0 &&
                radius > 0.5
            ) {
                const target =
                    playhead * Math.min(TREE_GROWN, video.duration - 0.05);

                if (Math.abs(video.currentTime - target) > 0.02) {
                    video.currentTime = target;
                }
            }

            drawSales({
                ctx,
                width: w,
                height: h,
                radius,
                videoRadius,
                video,
            });

            // Fade the finished picture as one (fading each part as it is
            // drawn would show the video's frame inside its background).
            if (fade > 0) {
                ctx.globalCompositeOperation = 'destination-out';
                ctx.globalAlpha = fade;
                ctx.fillRect(0, 0, w, h);
                ctx.globalAlpha = 1;
                ctx.globalCompositeOperation = 'source-over';
            }

            layer.dirty = true;
        });

        return () => {
            unframe();
            unbind();
            window.removeEventListener('keydown', onKey);
            window.removeEventListener('wheel', stopAdvance);
            window.removeEventListener('touchmove', stopAdvance);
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
        // Let the personal greeting land, then glide toward the story.
        advance.current = { age: 0, from: null };
    };

    return (
        <section
            aria-label="Our services"
            className="absolute inset-0 overflow-hidden"
        >
            {!closeCovered && (
                <div
                    className="gl-reveal absolute top-[68px] left-4 z-10"
                    style={{ animationDelay: '1800ms' }}
                >
                    <GlassButton
                        label="Close"
                        darkLabel={closeOnVideo}
                        onClick={() => onExit(false)}
                        className="h-11 w-28"
                    />
                </div>
            )}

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

            <div ref={salesRef} aria-hidden="true" className={SALES_LAYER}>
                <span>Make your</span>
                <span>sales grow</span>
            </div>
            <div ref={salesOverRef} aria-hidden="true" className={SALES_LAYER}>
                <span>Make your</span>
                <span>sales grow</span>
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
