import type { KeyboardEvent, ReactNode } from 'react';
import { useEffect, useRef, useState } from 'react';
import { useGlassBody } from './useGlassBody';

/** Toolbar and menu sizes, px, and how long one becomes the other, ms. */
const PILL = { width: 188, height: 56 };
const MENU_WIDTH = 252;
const ROW = 44;
const PAD = 10;
const OPEN_MS = 500;
/** The rows appear once the glass is big enough to hold them, ms. */
const ROWS_AT = 120;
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
 * icons to a list, swelling a little past its size, and back.
 */
export function GlassMenu({
    items,
    shortcuts = 3,
    label,
    onSelect,
}: GlassMenuProps) {
    const body = useRef<HTMLDivElement>(null);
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

    useEffect(() => {
        if (!touched.current) {
            return;
        }

        handle.current?.setChanging(true);
        const id = window.setTimeout(
            () => handle.current?.setChanging(false),
            OPEN_MS,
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

    const height = open ? items.length * ROW + PAD * 2 : PILL.height;

    return (
        // The room the menu grows into, so nothing around it moves.
        <div
            className="relative shrink-0"
            style={{
                width: MENU_WIDTH,
                height: items.length * ROW + PAD * 2,
            }}
        >
            <div
                ref={body}
                className="gl-body gl-morph absolute top-0 overflow-hidden"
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
                        className="gl-change-in flex flex-col"
                        style={{
                            width: MENU_WIDTH,
                            padding: PAD,
                            animationDelay: `${ROWS_AT}ms`,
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
                        className="gl-change-in flex items-center justify-around"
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
