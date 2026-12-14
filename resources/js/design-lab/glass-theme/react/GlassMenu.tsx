import type { Sheet } from '../renderer/GlassEngine';
import type { KeyboardEvent, ReactNode } from 'react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
    CLOSE_MS,
    contentAt,
    menuKeyframes,
    OPEN_MS,
    rowKeyframes,
    tailReach,
} from './dropletMorph';
import { useEngineStatus, useGlassEngine } from './GlassStage';
import { drawSheet } from './menuSheet';
import { useGlassBody } from './useGlassBody';

/** Toolbar and menu sizes, px. */
const PILL = { width: 188, height: 56 };
const MENU_WIDTH = 252;
const ROW = 44;
const PAD = 10;
const RADIUS = 28;

export interface GlassMenuItem {
    label: string;
    icon: ReactNode;
}

interface GlassMenuProps {
    items: GlassMenuItem[];
    /** How many of the items also sit in the toolbar. */
    shortcuts?: number;
    label: string;
    onSelect?: (index: number) => void;
}

/**
 * A toolbar that becomes a menu: one glass body changes shape from a pill of
 * icons to a list that rises out of the pressed icon like a droplet, and
 * falls back into it.
 */
export function GlassMenu({
    items,
    shortcuts = 3,
    label,
    onSelect,
}: GlassMenuProps) {
    const engine = useGlassEngine();
    const body = useRef<HTMLDivElement>(null);
    const room = useRef<HTMLDivElement>(null);
    const handle = useGlassBody(body, {
        radius: RADIUS,
        content: true,
        draggable: false,
        exact: true,
    });
    // The item whose toolbar icon opened the menu, or null when closed.
    const [from, setFrom] = useState<number | null>(null);
    const open = from !== null;
    const opener = useRef(0);
    const touched = useRef(false);

    const full = items.length * ROW + PAD * 2;

    // In droplet glass the content is drawn by the glass itself, and the
    // page's copy is kept invisible. Otherwise the page shows it.
    const status = useEngineStatus(engine);
    const sheets = useRef<{ menu: Sheet; toolbar: Sheet } | null>(null);

    useLayoutEffect(() => {
        const el = body.current;
        const content = el?.firstElementChild as HTMLElement | null;
        const drawn = engine.droplet && status === 'webgl' && !engine.isCalm();
        el?.classList.toggle('gl-drawn', drawn);

        if (!el || !content || !drawn) {
            handle.current?.setSheet(null);

            return;
        }

        const blank = (): Sheet => ({
            canvas: document.createElement('canvas'),
            width: 1,
            height: 1,
            alpha: 1,
            soft: 0,
            version: 0,
        });
        sheets.current ??= { menu: blank(), toolbar: blank() };
        const sheet = sheets.current[open ? 'menu' : 'toolbar'];
        const draw = () => drawSheet(sheet, content);
        draw();
        document.fonts?.ready.then(draw);

        if (!touched.current) {
            sheet.alpha = 1;
            sheet.soft = 0;
            handle.current?.setSheet(sheet);
        }

        // Hover is part of the drawing too.
        el.addEventListener('pointerover', draw);
        el.addEventListener('pointerout', draw);

        return () => {
            el.removeEventListener('pointerover', draw);
            el.removeEventListener('pointerout', draw);
        };
    }, [open, status, engine, handle]);

    // The droplet: the box is animated, and the glass follows it.
    useLayoutEffect(() => {
        const el = body.current;
        const around = room.current;

        if (!touched.current || !el?.animate || !around || engine.isCalm()) {
            return;
        }

        const glass = handle.current;
        // The pressed icon's centre, from the room's left edge.
        const icon =
            (MENU_WIDTH - PILL.width) / 2 +
            (PILL.width * (opener.current + 0.5)) / shortcuts;
        const timing: KeyframeAnimationOptions = {
            duration: open ? OPEN_MS : CLOSE_MS,
            direction: open ? 'normal' : 'reverse',
            easing: 'linear',
        };
        const box = el.animate(
            menuKeyframes({
                pill: PILL,
                menu: { width: MENU_WIDTH, height: full },
                radius: RADIUS,
                icon,
            }),
            timing,
        );
        const drawn = el.classList.contains('gl-drawn');
        const rows =
            open && !drawn
                ? el.firstElementChild?.animate(rowKeyframes(), timing)
                : undefined;
        let ms = 0;
        const stop = engine.onFrame((dt) => {
            // The content keeps the shape's own time, then runs on a little.
            ms =
                box.playState === 'finished'
                    ? Math.max(ms, Number(timing.duration)) + dt * 1000
                    : Number(box.currentTime ?? 0);

            if (drawn && sheets.current) {
                const c = contentAt(ms, open);
                const { menu, toolbar } = sheets.current;
                const [coming, going] = open
                    ? [menu, toolbar]
                    : [toolbar, menu];
                const sheet = c.arriving || c.done ? coming : going;
                sheet.alpha = c.done ? 1 : c.alpha;
                sheet.soft = c.done ? 0 : c.soft;
                glass?.setSheet(sheet);
                // A focus ring waits until the shape has arrived.
                el.classList.toggle('gl-moving', ms < Number(timing.duration));
            }

            const at = Number(box.currentTime ?? 0) / Number(timing.duration);
            const p = open ? at : 1 - at;
            const reach = box.playState === 'running' ? tailReach(p) : 0;

            if (reach <= 0) {
                glass?.setTail(null);

                return;
            }

            const shape = el.getBoundingClientRect();
            const base = around.getBoundingClientRect();
            const x = base.left + icon - (shape.left + shape.width / 2);
            const y = base.bottom - 8 - (shape.top + shape.height / 2);
            glass?.setTail({
                x: x * reach,
                y: y * reach,
                root: Math.min(shape.width, shape.height) * 0.34,
                end: 7,
            });
        });

        return () => {
            stop();
            box.cancel();
            rows?.cancel();
            el.classList.remove('gl-moving');
            glass?.setTail(null);
        };
    }, [open, engine, handle, full, shortcuts]);

    useEffect(() => {
        if (!touched.current) {
            return;
        }

        handle.current?.setChanging(true);
        const id = window.setTimeout(
            () => handle.current?.setChanging(false),
            open ? OPEN_MS : CLOSE_MS,
        );
        const focus = body.current?.querySelector<HTMLElement>(
            open
                ? `[data-item="${opener.current}"]`
                : `[data-shortcut="${opener.current}"]`,
        );
        focus?.focus({ preventScroll: true });

        return () => window.clearTimeout(id);
    }, [open, handle]);

    useEffect(() => {
        if (!open) {
            return;
        }

        const onDown = (e: PointerEvent) => {
            if (!body.current?.contains(e.target as Node)) {
                setFrom(null);
            }
        };
        document.addEventListener('pointerdown', onDown);

        return () => document.removeEventListener('pointerdown', onDown);
    }, [open]);

    const show = (index: number) => {
        touched.current = true;
        opener.current = index;
        setFrom(index);
    };

    const choose = (index: number) => {
        onSelect?.(index);
        setFrom(null);
    };

    const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
        if (!open) {
            return;
        }

        if (e.key === 'Escape') {
            e.preventDefault();
            setFrom(null);

            return;
        }

        const rows = Array.from(
            e.currentTarget.querySelectorAll<HTMLElement>('[data-item]'),
        );
        const at = rows.indexOf(document.activeElement as HTMLElement);
        const next: Record<string, number> = {
            ArrowDown: (at + 1) % rows.length,
            ArrowUp: (at - 1 + rows.length) % rows.length,
            Home: 0,
            End: rows.length - 1,
        };

        if (e.key in next) {
            e.preventDefault();
            rows[next[e.key]].focus({ preventScroll: true });
        }
    };

    const height = open ? full : PILL.height;

    return (
        // The room the menu rises into, so nothing around it moves.
        <div
            ref={room}
            className="relative shrink-0"
            style={{ width: MENU_WIDTH, height: full }}
        >
            <div
                ref={body}
                className="gl-body absolute bottom-0 overflow-hidden"
                style={{
                    width: open ? MENU_WIDTH : PILL.width,
                    height,
                    left: open ? 0 : (MENU_WIDTH - PILL.width) / 2,
                    borderRadius: RADIUS,
                }}
                onKeyDown={onKeyDown}
            >
                {open ? (
                    <div
                        key="menu"
                        role="menu"
                        aria-label={label}
                        className="absolute bottom-0 left-1/2 flex origin-bottom flex-col"
                        style={{
                            width: MENU_WIDTH,
                            padding: PAD,
                            transform: 'translateX(-50%)',
                        }}
                    >
                        {items.map((item, i) => (
                            <button
                                key={item.label}
                                type="button"
                                role="menuitem"
                                data-item={i}
                                className={`gl-row ${i === from ? 'gl-row--on' : ''}`}
                                style={{ height: ROW }}
                                onClick={() => choose(i)}
                            >
                                {item.icon}
                                {item.label}
                            </button>
                        ))}
                    </div>
                ) : (
                    <div
                        key="toolbar"
                        role="toolbar"
                        aria-label={label}
                        className="gl-change-in absolute bottom-0 left-1/2 flex -translate-x-1/2 items-center justify-around"
                        style={PILL}
                    >
                        {items.slice(0, shortcuts).map((item, i) => (
                            <button
                                key={item.label}
                                type="button"
                                data-shortcut={i}
                                aria-label={item.label}
                                aria-haspopup="menu"
                                aria-expanded={false}
                                className="gl-icon"
                                onClick={() => show(i)}
                            >
                                {item.icon}
                            </button>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
