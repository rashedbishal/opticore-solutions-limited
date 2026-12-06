import type { Project } from './content';
import { useEffect, useRef } from 'react';
import { GlassButton, GlassPanel } from '../glass-theme/react/components';
import { ATLAS_GRID } from './galaxy/tileArt';

interface ProjectPanelProps {
    project: Project | null;
    open: boolean;
    /** The atlas holding the project's (placeholder) image. */
    atlas: HTMLCanvasElement | null;
    onClose: () => void;
    /** Call to action: talk about a project like this. */
    onDiscuss: () => void;
}

/**
 * A jelly side panel describing one project. It drops in from the top (the
 * liquid-glass demo's falling sheet): the layout box moves with a long
 * ease-out, and the jelly follows on its springs, so it lands with a wobble.
 */
export function ProjectPanel({
    project,
    open,
    atlas,
    onClose,
    onDiscuss,
}: ProjectPanelProps) {
    const wrapper = useRef<HTMLDivElement>(null);
    const heading = useRef<HTMLHeadingElement>(null);
    const preview = useRef<HTMLCanvasElement>(null);

    // Escape or a click outside closes it.
    useEffect(() => {
        if (!open) {
            return;
        }

        heading.current?.focus({ preventScroll: true });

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
    }, [atlas, project]);

    return (
        <div
            ref={wrapper}
            data-no-scroll
            role="dialog"
            aria-modal="false"
            aria-label={project?.title ?? 'Project'}
            inert={!open}
            className="fixed top-[76px] right-4 bottom-4 z-30 w-[min(440px,calc(100vw-32px))]"
            style={{
                transform: open ? 'translateY(0)' : 'translateY(-115vh)',
                transition: open
                    ? 'transform 1.3s cubic-bezier(0.16, 1, 0.3, 1)'
                    : 'transform 0.75s cubic-bezier(0.7, 0, 0.84, 0)',
            }}
        >
            {project && (
                <GlassPanel
                    radius={36}
                    draggable={false}
                    className="flex h-full flex-col overflow-hidden p-6 md:p-7"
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
                </GlassPanel>
            )}
        </div>
    );
}
