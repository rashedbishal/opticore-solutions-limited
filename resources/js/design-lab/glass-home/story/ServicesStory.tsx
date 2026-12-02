import type { LayerSource } from '../../glass-theme/renderer/GlassEngine';
import { useEffect, useRef } from 'react';
import { GlassButton, GlassPanel } from '../../glass-theme/react/components';
import { useGlassEngine } from '../../glass-theme/react/GlassStage';
import { glassTheme } from '../../glass-theme/tokens';
import { SERVICES } from '../content';
import { bindScrollInput, VirtualScroll } from '../scroll';
import { drawSales, drawServiceArt } from './storyArt';

/** Scrolling (px) for the whole story. */
const STORY_LENGTH = 9000;

/**
 * The story's timeline, as fractions of its scroll:
 * greeting → "Services" → each service in turn → "Make your sales grow"
 * (the circle grows, the seedling grows) → the circle and seedling reverse
 * → back to the homepage.
 */
const T = {
    greetOut: [0.05, 0.1],
    titleIn: [0.07, 0.11],
    titleOut: [0.14, 0.18],
    services: [0.17, 0.7],
    salesIn: [0.7, 0.74],
    grow: [0.74, 0.86],
    reverse: [0.9, 0.985],
    exit: 0.995,
} as const;

function ramp(x: number, [a, b]: readonly [number, number]) {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));

    return t * t * (3 - 2 * t);
}

function rgbOf(hex: string) {
    const v = parseInt(hex.replace('#', ''), 16);

    return `${(v >> 16) & 255} ${(v >> 8) & 255} ${v & 255}`;
}

function mixHex(a: string, b: string, t: number) {
    const pa = parseInt(a.replace('#', ''), 16);
    const pb = parseInt(b.replace('#', ''), 16);
    const ch = (shift: number) =>
        Math.round(((pa >> shift) & 255) * (1 - t) + ((pb >> shift) & 255) * t);

    return `rgb(${ch(16)} ${ch(8)} ${ch(0)})`;
}

interface ServicesStoryProps {
    name: string;
    /** The story finished (or was closed): return to the homepage. */
    onExit: () => void;
}

/**
 * Full-screen, scroll-driven services story shown after the visitor enters
 * their name. Text is real DOM; line art and the seedling are drawn into
 * the scene behind the jelly, so the cards bend and blur them.
 */
export function ServicesStory({ name, onExit }: ServicesStoryProps) {
    const engine = useGlassEngine();
    const greetRef = useRef<HTMLDivElement>(null);
    const titleRef = useRef<HTMLHeadingElement>(null);
    const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
    const salesRef = useRef<HTMLDivElement>(null);
    const hintRef = useRef<HTMLParagraphElement>(null);
    const exitRef = useRef(onExit);

    useEffect(() => {
        exitRef.current = onExit;
    }, [onExit]);

    useEffect(() => {
        const scroll = new VirtualScroll(STORY_LENGTH, { min: 0, max: 1 });
        const canvas = document.createElement('canvas');
        const layer: LayerSource = { canvas, dirty: true };
        const ctx = canvas.getContext('2d');
        let time = 0;
        let exited = false;
        engine.setLayer(layer);

        const unbind = bindScrollInput((px) => scroll.push(px));

        const unframe = engine.onFrame((dt) => {
            const calm = engine.isCalm();
            time += dt;
            scroll.step(dt, calm);
            const p = scroll.value;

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

            const salesIn = ramp(p, T.salesIn);
            const grow = ramp(p, T.grow) * (1 - ramp(p, T.reverse));
            const cover = Math.hypot(w, h) / 2 + 4;
            const radius = salesIn > 0 ? 70 * salesIn + (cover - 70) * grow : 0;
            const sales = salesRef.current;

            if (sales) {
                const out = 1 - ramp(p, [0.96, 0.99]);
                sales.style.opacity = String(salesIn * out);
                // Over the grown circle the words turn light.
                sales.style.color = mixHex(
                    palette.inkActive,
                    '#ffffff',
                    Math.min(1, grow * 1.4),
                );
                sales.style.textShadow =
                    grow > 0.4 ? '0 2px 24px rgb(0 0 0 / 0.25)' : 'none';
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

            drawSales({
                ctx,
                width: w,
                height: h,
                radius,
                growth: grow,
                time,
                calm,
            });

            layer.dirty = true;
        });

        return () => {
            unframe();
            unbind();
            engine.setLayer(null);
        };
    }, [engine]);

    return (
        <section
            aria-label="Our services"
            className="absolute inset-0 overflow-hidden"
        >
            <GlassButton
                label="Close"
                onClick={onExit}
                className="absolute top-4 left-4 z-10 h-12 w-32"
            />

            <div
                ref={greetRef}
                className="absolute inset-x-4 top-1/2 -mt-16 text-center"
            >
                <p className="text-[clamp(28px,4vw,52px)] leading-tight font-semibold tracking-[-0.02em] text-(--gl-ink-active)">
                    Nice to meet you, {name}.
                </p>
                <p className="mt-3 text-[clamp(17px,1.6vw,22px)] text-(--gl-ink)">
                    Here’s how we can help.
                </p>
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
                </div>
            ))}

            <div
                ref={salesRef}
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-[4vw] top-1/2 flex -translate-y-1/2 items-center justify-between text-[clamp(30px,5vw,76px)] font-semibold tracking-[-0.03em] opacity-0"
            >
                <span>Make your</span>
                <span>sales grow</span>
            </div>
            <p className="sr-only">Make your sales grow.</p>

            <p
                ref={hintRef}
                className="absolute inset-x-0 bottom-6 text-center text-sm text-(--gl-ink-muted)"
            >
                Scroll to continue
            </p>
        </section>
    );
}
