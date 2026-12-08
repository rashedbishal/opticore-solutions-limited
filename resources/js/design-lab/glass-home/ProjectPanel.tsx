import type { Project } from './content';
import type { ScreenRect } from './galaxy/Galaxy';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { GlassButton, GlassPanel } from '../glass-theme/react/components';
import { ATLAS_GRID } from './galaxy/tileArt';
import { EASE_GROW, EXPAND_MS } from './StartFlow';

/** Closing is a little quicker than opening, ms. */
const CLOSE_MS = 500;
/** When the contents start to appear, ms into the growth, and how long
 * they take to leave. */
const CONTENT_AT = EXPAND_MS * 0.65;
const CONTENT_OUT = 150;
/** How far it swells past its size before settling, px a side. */
const OVERSHOOT = 10;
/** Side of the square it grows from when there is no image, px. */
const NO_IMAGE = 80;

/** A box as animation frame values. */
function frame(left: number, top: number, width: number, height: number) {
    return {
        left: `${left}px`,
        top: `${top}px`,
        width: `${width}px`,
        height: `${height}px`,
    };
}

function frameOf(box: ScreenRect | null) {
    const b = box ?? {
        cx: window.innerWidth / 2,
        cy: window.innerHeight / 2,
        w: NO_IMAGE,
        h: NO_IMAGE,
    };

    return frame(b.cx - b.w / 2, b.cy - b.h / 2, b.w, b.h);
}

interface ProjectPanelProps {
    project: Project | null;
    open: boolean;
    /** The atlas holding the project's (placeholder) image. */
    atlas: HTMLCanvasElement | null;
    /** Where the image it grows from is on screen now. */
    origin: () => ScreenRect | null;
    onClose: () => void;
    /** Call to action: talk about a project like this. */
    onDiscuss: () => void;
}

/**
 * A glass side panel describing one project. Like Start now, one body grows:
 * from the clicked image to the panel, swelling a little past it, and back
 * into the image on closing. The contents are laid out at their final size;
 * they blur away before it shrinks and sharpen as it arrives.
 */
export function ProjectPanel({
    project,
    open,
    atlas,
    origin,
    onClose,
    onDiscuss,
}: ProjectPanelProps) {
    const wrapper = useRef<HTMLDivElement>(null);
    const heading = useRef<HTMLHeadingElement>(null);
    const preview = useRef<HTMLCanvasElement>(null);
    const growth = useRef<Animation | null>(null);
    const originRef = useRef(origin);
    // The body exists while open and while shrinking back.
    const [present, setPresent] = useState(false);
    const [arrived, setArrived] = useState(false);
    // Which way it last finished moving (null once gone).
    const [settled, setSettled] = useState<boolean | null>(null);

    if (open && !present) {
        setPresent(true);
    }

    if (!present && settled !== null) {
        setSettled(null);
    }

    // A layout effect, so it is current before the growth below reads it.
    useLayoutEffect(() => {
        originRef.current = origin;
    });

    useLayoutEffect(() => {
        const el = wrapper.current;

        if (!el || !present) {
            return;
        }

        const calm = window.matchMedia(
            '(prefers-reduced-motion: reduce)',
        ).matches;
        // Where it is now (it may be closed part-way through growing).
        const now = el.getBoundingClientRect();
        growth.current?.cancel();
        const place = el.getBoundingClientRect();
        const image = frameOf(originRef.current());
        const timing = {
            duration: calm ? 1 : open ? EXPAND_MS : CLOSE_MS,
            fill: 'forwards' as const,
        };

        if (open) {
            const over = calm ? 0 : OVERSHOOT;
            const animation = el.animate(
                [
                    { ...image, easing: EASE_GROW },
                    {
                        ...frame(
                            place.left - over,
                            place.top - over,
                            place.width + over * 2,
                            place.height + over * 2,
                        ),
                        offset: 0.78,
                        easing: 'ease-in-out',
                    },
                    frame(place.left, place.top, place.width, place.height),
                ],
                timing,
            );
            growth.current = animation;
            animation.onfinish = () => {
                // Its own CSS box is the same: stop holding it.
                animation.cancel();
                setSettled(true);
            };
            const id = window.setTimeout(
                () => setArrived(true),
                calm ? 0 : CONTENT_AT,
            );

            return () => window.clearTimeout(id);
        }

        const animation = el.animate(
            [frame(now.left, now.top, now.width, now.height), image],
            { ...timing, easing: EASE_GROW },
        );
        growth.current = animation;
        animation.onfinish = () => {
            setSettled(false);
            setPresent(false);
        };
        const id = window.setTimeout(
            () => setArrived(false),
            calm ? 0 : CONTENT_OUT,
        );

        return () => window.clearTimeout(id);
    }, [open, present]);

    // Let go of the held end position once the body has gone.
    useLayoutEffect(() => {
        if (!present) {
            growth.current?.cancel();
            growth.current = null;
        }
    }, [present]);

    useEffect(() => {
        if (arrived) {
            heading.current?.focus({ preventScroll: true });
        }
    }, [arrived]);

    // Escape or a click outside closes it.
    useEffect(() => {
        if (!open) {
            return;
        }

        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                onClose();
            }
        };
        const onDown = (e: PointerEvent) => {
            const target = e.target as Element | null;

            if (
                target &&
                !wrapper.current?.contains(target) &&
                !target.closest('[data-no-scroll]')
            ) {
                onClose();
            }
        };

        window.addEventListener('keydown', onKey);
        document.addEventListener('pointerdown', onDown);

        return () => {
            window.removeEventListener('keydown', onKey);
            document.removeEventListener('pointerdown', onDown);
        };
    }, [open, onClose]);

    // PLACEHOLDER image: the project's tile from the atlas, drawn large.
    useEffect(() => {
        const canvas = preview.current;
        const ctx = canvas?.getContext('2d');

        if (!canvas || !ctx || !atlas || !project) {
            return;
        }

        const cell = atlas.width / ATLAS_GRID;
        const index = (project.number - 1) % (ATLAS_GRID * ATLAS_GRID);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(
            atlas,
            (index % ATLAS_GRID) * cell,
            Math.floor(index / ATLAS_GRID) * cell,
            cell,
            cell,
            0,
            0,
            canvas.width,
            canvas.height,
        );
    }, [atlas, project, arrived]);

    return (
        <div
            ref={wrapper}
            data-no-scroll
            role="dialog"
            aria-modal="false"
            aria-label={project?.title ?? 'Project'}
            inert={!open}
            className={`fixed top-[76px] right-4 bottom-4 z-30 w-[min(440px,calc(100vw-32px))] ${open ? '' : 'pointer-events-none'}`}
        >
            {project && present && (
                <GlassPanel
                    radius={36}
                    draggable={false}
                    ink
                    changing={settled !== open}
                    className="relative h-full w-full overflow-hidden"
                >
                    {arrived && (
                        <div
                            className={`absolute top-0 left-0 flex h-[calc(100dvh-92px)] w-[min(440px,calc(100vw-32px))] flex-col p-6 md:p-7 ${open ? 'gl-change-in' : 'gl-change-out'}`}
                        >
                            <div className="flex items-start justify-between gap-4">
                                <p className="pt-1 text-sm font-medium tracking-[0.2em] text-(--gl-ink-muted)">
                                    {String(project.number).padStart(3, '0')} ·{' '}
                                    {project.year}
                                </p>
                                <GlassButton
                                    label="Close"
                                    onClick={onClose}
                                    className="h-11 w-28 shrink-0"
                                />
                            </div>

                            <canvas
                                ref={preview}
                                width={512}
                                height={512}
                                aria-hidden="true"
                                className="mt-5 aspect-square max-h-[34vh] min-h-0 max-w-full flex-1 shrink self-center rounded-3xl"
                            />

                            <h2
                                ref={heading}
                                tabIndex={-1}
                                className="mt-5 shrink-0 text-[clamp(26px,3vw,40px)] leading-[1.05] font-semibold tracking-[-0.02em] text-(--gl-ink-active) outline-none"
                            >
                                {project.title}
                            </h2>
                            <p className="mt-1 shrink-0 text-[15px] font-medium text-(--gl-ink-muted)">
                                {project.category}
                            </p>
                            <p className="mt-3 line-clamp-4 shrink-0 text-[16px] leading-relaxed text-(--gl-ink)">
                                {project.description}
                            </p>

                            <div className="mt-auto shrink-0 pt-5">
                                <GlassButton
                                    label="Let's discuss"
                                    onClick={onDiscuss}
                                    className="h-14 w-full"
                                />
                            </div>
                        </div>
                    )}
                </GlassPanel>
            )}
        </div>
    );
}
