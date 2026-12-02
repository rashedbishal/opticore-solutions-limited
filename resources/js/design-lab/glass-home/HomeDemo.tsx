import '../glass-theme/glass-theme.css';

import type { StartStep } from './StartFlow';
import type { MouseEvent } from 'react';
import { useEffect, useRef, useState } from 'react';
import {
    GlassStage,
    useEngineStatus,
    useGlassEngine,
} from '../glass-theme/react/GlassStage';
import { TuningPanel } from '../glass-theme/react/TuningPanel';
import { LOGO_SRC, PROJECTS } from './content';
import { Galaxy } from './galaxy/Galaxy';
import { sampleLogo } from './galaxy/logoShape';
import { buildAtlas } from './galaxy/tileArt';
import { ProjectPanel } from './ProjectPanel';
import { bindScrollInput, VirtualScroll } from './scroll';
import { StartFlow } from './StartFlow';
import { ServicesStory } from './story/ServicesStory';

/** Scrolling (px) for one full loop: logo → fly-through → logo. */
const LOOP_LENGTH = 7000;
/** About how many image tiles form the logo. */
const LOGO_TILES = 1100;
/** Width / height of the placeholder logo, until the real one is sampled. */
const DEFAULT_LOGO_ASPECT = 1.28;

function smooth(x: number) {
    const t = Math.min(1, Math.max(0, x));

    return t * t * (3 - 2 * t);
}

/** How much of the hero shows at loop position t (0–1, wrapping). */
function heroAmount(t: number) {
    const u = ((t % 1) + 1) % 1;

    return 1 - smooth(u / 0.07) + smooth((u - 0.93) / 0.07);
}

interface Mode {
    step: StartStep;
    storyOpen: boolean;
    panelOpen: boolean;
}

function HomeScene() {
    const engine = useGlassEngine();
    const status = useEngineStatus(engine);
    // The demo mounts client-only, so the atlas canvas can be built here.
    const [galaxy] = useState(() => {
        const g = new Galaxy(PROJECTS.length);
        g.setAtlas(buildAtlas(PROJECTS));

        return g;
    });
    const [scroll] = useState(() => new VirtualScroll(LOOP_LENGTH));
    const [logoAspect, setLogoAspect] = useState(DEFAULT_LOGO_ASPECT);
    const [heroVisible, setHeroVisible] = useState(true);
    const [step, setStep] = useState<StartStep>('button');
    const [visitor, setVisitor] = useState('');
    const [storyOpen, setStoryOpen] = useState(false);
    const [panel, setPanel] = useState<{ index: number; open: boolean } | null>(
        null,
    );
    const [openRequest, setOpenRequest] = useState(0);

    const logoSlot = useRef<HTMLDivElement>(null);
    const headline = useRef<HTMLHeadingElement>(null);
    const hint = useRef<HTMLParagraphElement>(null);
    const caption = useRef<HTMLDivElement>(null);
    const main = useRef<HTMLElement>(null);
    const mode = useRef<Mode>({
        step: 'button',
        storyOpen: false,
        panelOpen: false,
    });

    const panelOpen = panel?.open ?? false;

    useEffect(() => {
        mode.current = { step, storyOpen, panelOpen };
    }, [step, storyOpen, panelOpen]);

    // Tiles: the placeholder atlas now, the logo's shape once sampled.
    useEffect(() => {
        engine.setTiles(galaxy);
        let cancelled = false;

        sampleLogo(LOGO_SRC, LOGO_TILES)
            .then((shape) => {
                if (!cancelled) {
                    galaxy.setShape(shape);
                    setLogoAspect(shape.aspect);
                }
            })
            .catch((error: unknown) => {
                console.warn('[home] could not sample the logo', error);
            });

        return () => {
            cancelled = true;
            engine.setTiles(null);
        };
    }, [engine, galaxy]);

    // Scrolling drives the loop (only while nothing else owns the screen).
    useEffect(
        () =>
            bindScrollInput((px) => {
                const m = mode.current;

                if (!m.storyOpen && !m.panelOpen && m.step === 'button') {
                    scroll.push(px);
                }
            }),
        [scroll],
    );

    // Per-frame: advance the loop, place the tiles, fade the hero.
    useEffect(() => {
        const pointer = { x: -9999, y: -9999 };
        const onMove = (e: PointerEvent) => {
            pointer.x = e.clientX;
            pointer.y = e.clientY;
        };
        window.addEventListener('pointermove', onMove, { passive: true });

        let time = 0;
        let shown = true;
        let hoveredProject = -1;
        let storyFade = 0;

        const unframe = engine.onFrame((dt) => {
            const calm = engine.isCalm();
            const m = mode.current;
            time += dt;
            scroll.step(dt, calm);

            const t = scroll.value;
            const hero = heroAmount(t);
            const visibilityTarget = m.storyOpen ? 0 : 1;
            galaxy.visibility +=
                (visibilityTarget - galaxy.visibility) *
                (1 - Math.exp(-dt * 3));

            const slot = logoSlot.current?.getBoundingClientRect();
            galaxy.update({
                t,
                dt,
                time,
                logo: slot
                    ? {
                          cx: slot.left + slot.width / 2,
                          cy: slot.top + slot.height / 2,
                          w: slot.width,
                          h: slot.height,
                      }
                    : {
                          cx: window.innerWidth / 2,
                          cy: window.innerHeight / 3,
                          w: 0,
                          h: 0,
                      },
                width: window.innerWidth,
                height: window.innerHeight,
                pointerX: pointer.x,
                pointerY: pointer.y,
                calm,
            });

            // Hover a tile in flight: highlight it and show its caption.
            const flying = hero < 0.3 && !m.storyOpen && !m.panelOpen;
            galaxy.hovered = flying ? galaxy.hitTest(pointer.x, pointer.y) : -1;
            const project = galaxy.projectOf(galaxy.hovered);

            if (main.current) {
                main.current.style.cursor = project >= 0 ? 'pointer' : '';
            }

            if (caption.current && project !== hoveredProject) {
                hoveredProject = project;
                const p = PROJECTS[project];
                caption.current.style.opacity = p ? '1' : '0';

                if (p) {
                    const [num, title] = caption.current.children;
                    num.textContent = String(p.number).padStart(3, '0');
                    title.textContent = `${p.title} · ${p.category}`;
                }
            }

            // The headline also fades while the story takes the screen.
            storyFade +=
                ((m.step === 'story' ? 1 : 0) - storyFade) *
                (1 - Math.exp(-dt * 5));
            const words = hero * (1 - storyFade);

            if (headline.current) {
                headline.current.style.opacity = String(words);
                headline.current.style.transform = `translateY(${((1 - words) * -40).toFixed(1)}px)`;
                headline.current.style.filter =
                    words < 0.99
                        ? `blur(${((1 - words) * 10).toFixed(1)}px)`
                        : '';
            }

            if (hint.current) {
                hint.current.style.opacity = String(
                    m.step === 'button' ? hero : 0,
                );
            }

            const nowShown = hero > 0.5;

            if (nowShown !== shown) {
                shown = nowShown;
                setHeroVisible(nowShown);
            }
        });

        return () => {
            unframe();
            window.removeEventListener('pointermove', onMove);
        };
    }, [engine, galaxy, scroll]);

    const openProject = (e: MouseEvent<HTMLElement>) => {
        const target = e.target as Element;

        if (target.closest('button, input, a, [data-no-scroll], .gl-body')) {
            return;
        }

        const index = galaxy.projectOf(galaxy.hitTest(e.clientX, e.clientY));

        if (index >= 0) {
            setPanel({ index, open: true });
        }
    };

    const closePanel = () => {
        setPanel((current) => (current ? { ...current, open: false } : null));
    };

    const discuss = () => {
        closePanel();
        // Back to the hero, then open the name step.
        scroll.set(0);
        setOpenRequest((n) => n + 1);
    };

    const endStory = () => {
        scroll.set(0);
        setStoryOpen(false);
    };

    // In the story the hero gives its room to the full-screen body.
    const collapsed = step === 'story';
    const project = panel ? PROJECTS[panel.index] : null;

    return (
        <main
            ref={main}
            onClick={openProject}
            className="relative h-dvh touch-none overflow-hidden select-none"
        >
            <div className="pointer-events-none flex h-full flex-col items-center justify-center gap-[3vh] px-4">
                <div
                    ref={logoSlot}
                    aria-hidden="true"
                    className="flex shrink-0 justify-center"
                    style={{
                        height: collapsed ? 0 : 'clamp(240px, 48vh, 560px)',
                        aspectRatio: String(logoAspect),
                        transition:
                            'height 1.3s cubic-bezier(0.45, 0, 0.55, 1)',
                    }}
                >
                    {status === 'fallback' && (
                        <img src={LOGO_SRC} alt="" className="h-full w-auto" />
                    )}
                </div>

                {/* PLACEHOLDER headline copy. */}
                <h1
                    ref={headline}
                    className="shrink-0 overflow-hidden text-center text-[clamp(36px,5vw,72px)] leading-[1.05] font-semibold tracking-[-0.03em] text-(--gl-ink-active)"
                    style={{
                        maxHeight: collapsed ? 0 : 240,
                        transition:
                            'max-height 1.3s cubic-bezier(0.45, 0, 0.55, 1)',
                    }}
                >
                    <span className="sr-only">Opticore Solutions. </span>
                    Clarity, in motion.
                </h1>

                <StartFlow
                    hidden={!heroVisible || panelOpen}
                    openRequest={openRequest}
                    storyOpen={storyOpen}
                    onStep={setStep}
                    onName={(name) => {
                        setVisitor(name);
                        setStoryOpen(true);
                    }}
                />
            </div>

            <p
                ref={hint}
                className="pointer-events-none absolute inset-x-0 bottom-6 text-center text-sm text-(--gl-ink-muted)"
            >
                Scroll to fly through our work
            </p>

            <div
                ref={caption}
                aria-hidden="true"
                className="pointer-events-none absolute bottom-6 left-6 flex items-baseline gap-3 opacity-0 transition-opacity duration-200"
            >
                <span className="text-[44px] leading-none font-light text-(--gl-ink-active) italic" />
                <span className="text-sm text-(--gl-ink)" />
            </div>

            {/* Keyboard and screen-reader access to the projects in the galaxy. */}
            <nav
                aria-label="Projects"
                className="sr-only focus-within:not-sr-only focus-within:fixed focus-within:bottom-4 focus-within:left-4 focus-within:z-40 focus-within:max-h-[50vh] focus-within:overflow-y-auto focus-within:rounded-2xl focus-within:bg-black/70 focus-within:p-3 focus-within:text-white"
            >
                <ul>
                    {PROJECTS.map((p, i) => (
                        <li key={p.number}>
                            <button
                                type="button"
                                className="px-2 py-1 text-left text-sm"
                                onClick={() =>
                                    setPanel({ index: i, open: true })
                                }
                            >
                                {p.title} · {p.category}
                            </button>
                        </li>
                    ))}
                </ul>
            </nav>

            {storyOpen && (
                <div
                    className="gl-reveal fixed inset-0 z-20"
                    style={{ animationDelay: '1100ms' }}
                >
                    <ServicesStory name={visitor} onExit={endStory} />
                </div>
            )}

            <ProjectPanel
                project={project}
                open={panelOpen}
                atlas={galaxy.atlas}
                onClose={closePanel}
                onDiscuss={discuss}
            />
        </main>
    );
}

export default function HomeDemo() {
    return (
        <GlassStage>
            <HomeScene />
            <TuningPanel />
        </GlassStage>
    );
}
