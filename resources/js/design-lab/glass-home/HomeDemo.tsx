import '../glass-theme/glass-theme.css';

import type { StartStep } from './StartFlow';
import type { MouseEvent } from 'react';
import { useEffect, useRef, useState } from 'react';
import {
    GlassStage,
    useEngineStatus,
    useGlassEngine,
} from '../glass-theme/react/GlassStage';
import { ModeToggle } from '../glass-theme/react/ModeToggle';
import { LOGO_SRC, PROJECTS } from './content';
import { Galaxy } from './galaxy/Galaxy';
import { sampleLogo } from './galaxy/logoShape';
import { buildAtlas } from './galaxy/tileArt';
import { ProjectPanel } from './ProjectPanel';
import { StartFlow } from './StartFlow';
import { FLIGHT, GLIDE, ServicesStory } from './story/ServicesStory';
import { StoryShared } from './story/StoryShared';
import { useHomeUnderlay } from './useHomeUnderlay';

/** After the container starts growing, the logo waits this long (s) then forms over FORM_TIME (s). */
const FORM_DELAY = 1.2;
const FORM_TIME = 2.6;
/** That many logo tiles (about) form the logo in the services flow. */
const LOGO_TILES = 2200;
/** Width / height of the placeholder logo, until the real one is sampled. */
const DEFAULT_LOGO_ASPECT = 1.28;

function smooth(x: number) {
    const t = Math.min(1, Math.max(0, x));

    return t * t * (3 - 2 * t);
}

function HomeScene() {
    const engine = useGlassEngine();
    // The demo mounts client-only, so the atlas canvas can be built here.
    const [galaxy] = useState(() => {
        const g = new Galaxy(PROJECTS.length);
        g.setAtlas(buildAtlas(PROJECTS));

        return g;
    });
    const [shared] = useState(() => new StoryShared());
    const [logoAspect, setLogoAspect] = useState(DEFAULT_LOGO_ASPECT);
    const [step, setStep] = useState<StartStep>('button');
    const [storyOpen, setStoryOpen] = useState(false);
    // The story faded out by itself: the button returns without squeezing.
    const [faded, setFaded] = useState(false);
    // `tile` is the image it grew from (-1 when opened by keyboard).
    const [panel, setPanel] = useState<{
        index: number;
        tile: number;
        open: boolean;
    } | null>(null);

    const caption = useRef<HTMLDivElement>(null);
    const main = useRef<HTMLElement>(null);
    const mode = useRef({ storyOpen: false, panelOpen: false });
    // With WebGL the logo and headline are drawn behind the glass, and the
    // page's own copies are kept invisible.
    const logoImage = useRef<HTMLImageElement>(null);
    const headline = useRef<HTMLSpanElement>(null);
    const inScene = useEngineStatus(engine) === 'webgl';
    useHomeUnderlay(logoImage, headline);

    const panelOpen = panel?.open ?? false;

    useEffect(() => {
        mode.current = { storyOpen, panelOpen };
        shared.setPaused(panelOpen);
    }, [storyOpen, panelOpen, shared]);

    // The logo's shape, sampled once; the tiles form it in the services flow.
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

    // Per-frame: place the tiles from the story's progress.
    useEffect(() => {
        const pointer = { x: -9999, y: -9999 };
        const onMove = (e: PointerEvent) => {
            pointer.x = e.clientX;
            pointer.y = e.clientY;
        };
        window.addEventListener('pointermove', onMove, { passive: true });

        let time = 0;
        let hoveredProject = -1;
        let openedAt = -1;

        const unframe = engine.onFrame((dt) => {
            const calm = engine.isCalm();
            const m = mode.current;
            time += dt;

            // The logo forms slowly once the container has grown.
            if (m.storyOpen && openedAt < 0) {
                openedAt = time;
            } else if (!m.storyOpen) {
                openedAt = -1;
            }

            const form = calm
                ? 1
                : m.storyOpen
                  ? Math.min(
                        1,
                        Math.max(0, (time - openedAt - FORM_DELAY) / FORM_TIME),
                    )
                  : 0;
            const p = shared.progress;
            const flight = Math.min(
                1,
                Math.max(0, (p - FLIGHT[0]) / (FLIGHT[1] - FLIGHT[0])),
            );
            const slot = shared.logoSlot?.getBoundingClientRect();
            // The logo leaves its place beside the greeting for the middle
            // of the screen, where the camera flies into it.
            const glide = smooth((p - GLIDE[0]) / (GLIDE[1] - GLIDE[0]));
            const toCentre = (from: number, to: number) =>
                from + (to - from) * glide;
            // The tiles exist only while the story is open.
            const target = m.storyOpen && slot ? 1 : 0;
            galaxy.visibility +=
                (target - galaxy.visibility) * (1 - Math.exp(-dt * 4));

            galaxy.update({
                t: flight,
                form,
                dt,
                time,
                logo: slot
                    ? {
                          cx: toCentre(
                              slot.left + slot.width / 2,
                              window.innerWidth / 2,
                          ),
                          cy: toCentre(
                              slot.top + slot.height / 2,
                              window.innerHeight / 2,
                          ),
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
                calm,
            });

            // Hover a card in flight: highlight it and show its caption.
            const flying =
                flight > 0 && flight < 1 && !m.panelOpen && m.storyOpen;
            galaxy.hovered = flying ? galaxy.hitTest(pointer.x, pointer.y) : -1;
            const project = galaxy.projectOf(galaxy.hovered);

            if (main.current) {
                main.current.style.cursor = project >= 0 ? 'pointer' : '';
            }

            if (caption.current && project !== hoveredProject) {
                hoveredProject = project;
                const proj = PROJECTS[project];
                caption.current.style.opacity = proj ? '1' : '0';

                if (proj) {
                    const [num, title] = caption.current.children;
                    num.textContent = String(proj.number).padStart(3, '0');
                    title.textContent = `${proj.title} · ${proj.category}`;
                }
            }
        });

        return () => {
            unframe();
            window.removeEventListener('pointermove', onMove);
        };
    }, [engine, galaxy, shared]);

    const openProject = (e: MouseEvent<HTMLElement>) => {
        const target = e.target as Element;

        if (target.closest('button, input, a, [data-no-scroll], .gl-body')) {
            return;
        }

        const tile = galaxy.hitTest(e.clientX, e.clientY);
        const index = galaxy.projectOf(tile);

        if (index >= 0) {
            setPanel({ index, tile, open: true });
        }
    };

    const closePanel = () => {
        setPanel((current) => (current ? { ...current, open: false } : null));
    };

    // "Let's discuss": back to the story's opening scene, where the name is.
    const discuss = () => {
        closePanel();
        shared.restart();
    };

    const endStory = (byFading: boolean) => {
        setFaded(byFading);
        setStoryOpen(false);
    };

    // In the story the home page gives its room to the full-screen body.
    const collapsed = step === 'story';
    const project = panel ? PROJECTS[panel.index] : null;

    return (
        <main
            ref={main}
            onClick={openProject}
            className="relative h-dvh touch-none overflow-hidden select-none"
        >
            <div className="pointer-events-none flex h-full flex-col items-center justify-center gap-[3vh] px-4">
                {/* The static logo. */}
                <div
                    className="flex shrink-0 justify-center"
                    style={{
                        // Never wider than the screen (less its padding).
                        height: `min(clamp(240px, 48vh, 560px), calc((100vw - 2rem) / ${logoAspect}))`,
                        aspectRatio: String(logoAspect),
                        opacity: collapsed ? 0 : 1,
                        transition: 'opacity 0.7s ease',
                    }}
                >
                    <img
                        ref={logoImage}
                        src={LOGO_SRC}
                        alt="Opticore Solutions"
                        className={`h-full w-auto ${inScene ? 'opacity-0' : ''}`}
                    />
                </div>

                {/* PLACEHOLDER headline copy. */}
                <h1
                    className="shrink-0 overflow-hidden text-center text-[clamp(36px,5vw,72px)] leading-[1.05] font-semibold tracking-[-0.03em] text-(--gl-ink-active)"
                    style={{
                        maxHeight: 240,
                        opacity: collapsed ? 0 : 1,
                        transition: 'opacity 0.7s ease',
                    }}
                >
                    <span className="sr-only">Opticore Solutions. </span>
                    <span ref={headline} className={inScene ? 'opacity-0' : ''}>
                        Clarity, in motion.
                    </span>
                </h1>

                <StartFlow
                    hidden={panelOpen}
                    storyOpen={storyOpen}
                    faded={faded}
                    onStep={(next) => {
                        setStep(next);

                        if (next === 'story') {
                            setStoryOpen(true);
                        }
                    }}
                />
            </div>

            <div
                ref={caption}
                aria-hidden="true"
                className="pointer-events-none absolute bottom-6 left-6 flex items-baseline gap-3 opacity-0 transition-opacity duration-200"
            >
                <span className="text-[44px] leading-none font-light text-(--gl-ink-active) italic" />
                <span className="text-sm text-(--gl-ink)" />
            </div>

            {/* Keyboard and screen-reader access to the projects. */}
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
                                    setPanel({
                                        index: i,
                                        tile: -1,
                                        open: true,
                                    })
                                }
                            >
                                {p.title} · {p.category}
                            </button>
                        </li>
                    ))}
                </ul>
            </nav>

            {storyOpen && (
                <div className="fixed inset-0 z-20">
                    <ServicesStory
                        shared={shared}
                        logoAspect={logoAspect}
                        onExit={endStory}
                    />
                </div>
            )}

            <ProjectPanel
                project={project}
                open={panelOpen}
                atlas={galaxy.atlas}
                origin={() => galaxy.boxOf(panel?.tile ?? -1)}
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
            <ModeToggle />
        </GlassStage>
    );
}
