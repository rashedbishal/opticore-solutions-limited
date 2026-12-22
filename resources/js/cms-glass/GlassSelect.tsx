import type {
    ChangeEvent,
    ReactElement,
    ReactNode,
    SelectHTMLAttributes,
} from 'react';
import {
    Children,
    Fragment,
    isValidElement,
    useCallback,
    useEffect,
    useId,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
} from 'react';
import { createPortal } from 'react-dom';

/**
 * Drop-in replacement for <select> in the CMS. The field melts into a bright drop that swells into one
 * frosted glass panel holding every option (long lists scroll inside it); closing plays it backwards.
 */

const clamp = (v: number, a = 0, b = 1) => Math.min(Math.max(v, a), b);
const smoothstep = (a: number, b: number, v: number) => {
    const t = clamp((v - a) / (b - a));

    return t * t * (3 - 2 * t);
};

type Spring = { x: number; v: number };
const spring = (): Spring => ({ x: 0, v: 0 });
const step = (s: Spring, target: number, k: number, c: number, dt: number) => {
    s.v += ((target - s.x) * k - s.v * c) * dt;
    s.x += s.v * dt;
};

type Opt = { value: string; label: string; disabled: boolean };

function readOptions(children: ReactNode): Opt[] {
    const out: Opt[] = [];

    const walk = (nodes: ReactNode, groupDisabled = false) => {
        Children.forEach(nodes, (child) => {
            if (!isValidElement(child)) {
                return;
            }

            const el = child as ReactElement<{
                value?: string | number;
                disabled?: boolean;
                children?: ReactNode;
            }>;

            if (el.type === 'option') {
                const text = Children.toArray(el.props.children)
                    .map((c) =>
                        typeof c === 'string' || typeof c === 'number'
                            ? String(c)
                            : '',
                    )
                    .join('');
                out.push({
                    value: String(el.props.value ?? text),
                    label: text,
                    disabled: Boolean(el.props.disabled) || groupDisabled,
                });
            } else if (el.type === 'optgroup' || el.type === Fragment) {
                walk(
                    el.props.children,
                    groupDisabled || Boolean(el.props.disabled),
                );
            }
        });
    };

    walk(children);

    return out;
}

/** The old native-select styling is dropped; only classes that place the field in its row are kept. */
const LAYOUT =
    /^(?:(?:sm|md|lg|xl|2xl):)*(?:-?m[trblxyse]?-|w-|min-w-|max-w-|flex-|grow|shrink|basis-|col-|row-|self-|justify-self-|order-|hidden$|block$)/;
const layoutOnly = (classes: string) =>
    classes
        .split(/\s+/)
        .filter((c) => LAYOUT.test(c))
        .join(' ');

type Props = Omit<SelectHTMLAttributes<HTMLSelectElement>, 'size'>;

export default function GlassSelect(props: Props) {
    if (props.multiple) {
        // A multi-select cannot be a pill list: keep the browser's own control.
        return <select {...props} />;
    }

    return <Glass {...props} />;
}

function Glass({
    value,
    defaultValue,
    onChange,
    name,
    id,
    disabled,
    className = '',
    children,
    required,
    onBlur,
    'aria-label': ariaLabel,
}: Props) {
    const options = useMemo(() => readOptions(children), [children]);
    const [inner, setInner] = useState<string>(String(defaultValue ?? ''));
    const current = value !== undefined ? String(value) : inner;
    const selected =
        options.find((o) => o.value === current) ??
        options.find((o) => o.value === '') ??
        undefined;
    const placeholder = options.find((o) => o.value === '');
    const shown =
        options.find((o) => o.value === current) ?? placeholder ?? options[0];
    const isEmpty = !options.find((o) => o.value === current) || current === '';

    const field = useRef<HTMLButtonElement>(null);
    const [open, setOpen] = useState(false);
    const uid = useId().replace(/:/g, '');
    const fold = useRef<(() => void) | null>(null);

    const choose = useCallback(
        (opt: Opt) => {
            if (opt.disabled) {
                return;
            }

            setInner(opt.value);
            const target = { value: opt.value, name: name ?? '', id: id ?? '' };
            onChange?.({
                target,
                currentTarget: target,
            } as unknown as ChangeEvent<HTMLSelectElement>);
            field.current?.focus({ preventScroll: true });
        },
        [id, name, onChange],
    );

    void selected;

    return (
        <div className={`gs-field ${layoutOnly(className)}`}>
            {name && <input type="hidden" name={name} value={current} />}
            <button
                ref={field}
                id={id}
                type="button"
                disabled={disabled}
                aria-haspopup="listbox"
                aria-expanded={open}
                aria-required={required}
                aria-label={ariaLabel}
                onBlur={onBlur as never}
                onClick={() => {
                    if (!open) {
                        setOpen(true);
                    } else if (fold.current) {
                        fold.current();
                    } else {
                        setOpen(false);
                    }
                }}
                onKeyDown={(e) => {
                    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                        e.preventDefault();
                        setOpen(true);
                    }
                }}
                className={`gs-select gs-glossy ${isEmpty ? 'gs-empty' : ''} ${open ? 'gs-open' : ''}`}
                onPointerMove={(e) => {
                    const r = e.currentTarget.getBoundingClientRect();
                    e.currentTarget.style.setProperty(
                        '--mx',
                        `${((e.clientX - r.left) / r.width) * 100}%`,
                    );
                    e.currentTarget.style.setProperty(
                        '--my',
                        `${((e.clientY - r.top) / r.height) * 100}%`,
                    );
                }}
            >
                <span className="gs-value">{shown?.label || ' '}</span>
                <svg
                    className="gs-chevron"
                    width="16"
                    height="10"
                    viewBox="0 0 16 10"
                    aria-hidden="true"
                >
                    <path
                        d="M2 2l6 6 6-6"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    />
                </svg>
            </button>
            {open &&
                createPortal(
                    <Sheet
                        uid={uid}
                        field={field}
                        fold={fold}
                        options={options}
                        current={current}
                        onChoose={choose}
                        onClose={() => setOpen(false)}
                    />,
                    document.body,
                )}
        </div>
    );
}

type PanelProps = {
    uid?: string;
    fold?: React.MutableRefObject<(() => void) | null>;
    field: React.RefObject<HTMLButtonElement | null>;
    options: Opt[];
    current: string;
    onChoose: (o: Opt) => void;
    onClose: () => void;
};

/** Closes when the page is clicked outside, or Escape is pressed. */
function useDismiss(
    field: PanelProps['field'],
    panel: React.RefObject<HTMLElement | null>,
    onClose: () => void,
) {
    useEffect(() => {
        const down = (e: PointerEvent) => {
            const t = e.target as Node;

            if (panel.current?.contains(t) || field.current?.contains(t)) {
                return;
            }

            onClose();
        };
        const key = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                e.stopPropagation();
                onClose();
                field.current?.focus({ preventScroll: true });
            }
        };
        document.addEventListener('pointerdown', down, true);
        document.addEventListener('keydown', key, true);

        return () => {
            document.removeEventListener('pointerdown', down, true);
            document.removeEventListener('keydown', key, true);
        };
    }, [field, panel, onClose]);
}

/*
 * The dropdown: the field melts into a small bright drop, the drop swells (and rises or falls) into the
 * frosted panel, and the options slide into it out of a blur. Closing plays the same thing backwards.
 * One spring (`e`: 0 = field, 1 = open) drives everything, so a click mid-way simply reverses it.
 */
const ITEM = 44;
const PAD = 10;
const OPEN = { k: 44, c: 9.2 }; // a little overshoot, then it settles
const CLOSE = { k: 52, c: 15 };

function Sheet({
    field,
    fold: foldRef,
    options,
    current,
    onChoose,
    onClose,
}: PanelProps) {
    const root = useRef<HTMLDivElement>(null);
    const list = useRef<HTMLDivElement>(null);
    const flash = useRef<HTMLDivElement>(null);
    const tail = useRef<HTMLDivElement>(null);
    const want = useRef(true);
    const [active, setActive] = useState(
        Math.max(
            0,
            options.findIndex((o) => o.value === current),
        ),
    );
    const n = options.length;

    const closeRef = useRef(onClose);
    useEffect(() => {
        closeRef.current = onClose;
    });

    const foldImpl = useRef<() => void>(() => {});
    const requestFold = useCallback(() => foldImpl.current(), []);
    useDismiss(field, root, requestFold);

    useEffect(() => {
        if (foldRef) {
            foldRef.current = requestFold;
        }

        return () => {
            if (foldRef) {
                foldRef.current = null;
            }
        };
    }, [foldRef, requestFold]);

    useLayoutEffect(() => {
        const btn = field.current;
        const host = root.current;
        const inner = list.current;
        const glow = flash.current;

        if (!btn || !host || !inner || !glow) {
            return;
        }

        const reduce = window.matchMedia(
            '(prefers-reduced-motion: reduce)',
        ).matches;
        const E = spring();
        let pace = 0;
        let raf = 0;
        let last: number | null = null;
        let finished = false;

        // how tall the panel wants to be, and whether it opens upwards
        const r0 = btn.getBoundingClientRect();
        // the panel takes the field's place (as the menu does in Apple's clip): it grows down from the field's top
        // edge, or up from its bottom edge when there is more room above
        const below = window.innerHeight - r0.top - 16;
        const above = r0.bottom - 16;
        const want0 = n * ITEM + PAD * 2;
        const up = below < Math.min(want0, 260) && above > below;
        const H = Math.max(
            ITEM + PAD * 2,
            Math.min(want0, up ? above : below, window.innerHeight * 0.6),
        );
        inner.style.height = `${H}px`;

        const draw = () => {
            const r = btn.getBoundingClientRect();
            const W = Math.max(r.width, 220);
            const left = Math.max(
                8,
                Math.min(r.left, window.innerWidth - W - 8),
            );
            const top = up ? r.bottom - H : r.top;
            const e = E.x;

            // where the drop is when it is smallest: in the middle of the field
            const dW = Math.min(46, r.width);
            const dH = Math.min(46, r.height);
            const dx = r.left + r.width / 2 - dW / 2;
            const dy = r.top + r.height / 2 - dH / 2;

            const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
            let x: number, y: number, w: number, h: number;

            if (e < 0.22) {
                const t = smoothstep(0, 0.22, e);
                x = lerp(r.left, dx, t);
                y = lerp(r.top, dy, t);
                w = lerp(r.width, dW, t);
                h = lerp(r.height, dH, t);
            } else {
                const u = (e - 0.22) / 0.78; // may pass 1: the overshoot
                x = lerp(dx, left, u);
                y = lerp(dy, top, u);
                w = lerp(dW, W, u);
                h = lerp(dH, H, u);
            }

            w = Math.max(w, 1);
            h = Math.max(h, 1);
            host.style.left = `${x.toFixed(2)}px`;
            host.style.top = `${y.toFixed(2)}px`;
            host.style.width = `${w.toFixed(2)}px`;
            host.style.height = `${h.toFixed(2)}px`;
            host.style.borderRadius = `${Math.min(w / 2, h / 2, 28).toFixed(2)}px`;
            host.style.opacity = smoothstep(0, 0.05, e).toFixed(3);
            host.style.visibility =
                e > 0.002 || want.current ? 'visible' : 'hidden';

            // the drop is blown out white while it grows, then clears to frosted glass
            const white =
                smoothstep(0.03, 0.2, e) * (1 - smoothstep(0.6, 0.97, e));
            glow.style.opacity = (white * 0.94).toFixed(3);

            // the options arrive blurred, sliding down into place
            const seen = smoothstep(0.5, 0.88, e);
            const sharp = smoothstep(0.55, 0.98, e);
            const slide =
                (1 - smoothstep(0.45, 1, e)) * Math.min(H * 0.55, 120);
            const settled = e > 0.999 && Math.abs(E.v) < 0.01;
            inner.style.width = `${W}px`;
            inner.style.transform = settled
                ? ''
                : `translate(${((w - W) / 2).toFixed(2)}px, ${((h - H) / 2 - slide).toFixed(2)}px)`;
            inner.style.opacity = seen < 0.999 ? seen.toFixed(3) : '';
            inner.style.filter =
                sharp < 0.999 ? `blur(${((1 - sharp) * 6).toFixed(2)}px)` : '';
            inner.style.overflowY = settled ? 'auto' : 'hidden';
            inner.classList.toggle(
                'gs-scrollable',
                settled && inner.scrollHeight > inner.clientHeight + 2,
            );

            const ready = e > 0.85 && want.current;
            host.style.pointerEvents = ready ? 'auto' : 'none';

            // the field melts into the drop: its own glass steps aside and its text blurs away
            const on = want.current || e > 0.004 || E.v !== 0;
            btn.classList.toggle('gs-goo-on', on);
            const melt = 1 - smoothstep(0, 0.14, e);
            const fade = on ? melt : 1;

            for (const el of [
                btn.querySelector<HTMLElement>('.gs-value'),
                btn.querySelector<HTMLElement>('.gs-chevron'),
            ]) {
                if (el) {
                    el.style.opacity = fade < 0.999 ? fade.toFixed(3) : '';
                    el.style.filter =
                        fade < 0.999
                            ? `blur(${((1 - fade) * 5).toFixed(2)}px)`
                            : '';
                }
            }

            // closing: the drop pulls toward the field and leaves a small tail pointing at it
            const tailEl = tail.current;

            if (tailEl) {
                const k = want.current
                    ? 0
                    : smoothstep(0.1, 0.3, e) * (1 - smoothstep(0.3, 0.62, e));
                tailEl.style.opacity = k.toFixed(3);
                tailEl.style.left = `${(x + w / 2 - 7).toFixed(2)}px`;
                tailEl.style.top = `${(up ? y + h : y - 30 * k).toFixed(2)}px`;
                tailEl.style.height = `${(30 * k).toFixed(2)}px`;
                tailEl.style.transform = up ? 'scaleY(-1)' : '';
            }
        };

        const loop = (now: number) => {
            const dt = last === null ? 0 : Math.min((now - last) / 1000, 0.05);
            last = now;
            const p = want.current ? OPEN : CLOSE;

            for (let left = dt; left > 0; left -= 1 / 240) {
                step(
                    E,
                    want.current ? 1 : 0,
                    p.k,
                    p.c,
                    Math.min(left, 1 / 240),
                );

                if (E.x < 0) {
                    E.x = 0;
                    E.v = 0;
                }
            }

            draw();

            if (
                !want.current &&
                E.x < 0.003 &&
                Math.abs(E.v) < 0.05 &&
                !finished
            ) {
                finished = true;
                closeRef.current();

                return;
            }

            raf = requestAnimationFrame(loop);
        };

        foldImpl.current = () => {
            want.current = false;

            if (reduce) {
                E.x = 0;
                E.v = 0;
            }
        };

        if (reduce) {
            E.x = 1;
            pace = 1;
        }

        void pace;

        // Keep the field where the panel has room to grow.
        draw();
        raf = requestAnimationFrame(loop);

        return () => {
            cancelAnimationFrame(raf);
            btn.classList.remove('gs-goo-on');

            for (const el of [
                btn.querySelector<HTMLElement>('.gs-value'),
                btn.querySelector<HTMLElement>('.gs-chevron'),
            ]) {
                if (el) {
                    el.style.opacity = '';
                    el.style.filter = '';
                }
            }
        };
    }, [field, n]);

    useEffect(() => {
        root.current
            ?.querySelector<HTMLElement>('[data-active="true"]')
            ?.scrollIntoView({ block: 'nearest' });
    }, [active]);

    useEffect(() => {
        root.current?.focus({ preventScroll: true });
    }, []);

    const pick = (o: Opt) => {
        if (o.disabled) {
            return;
        }

        onChoose(o);
        foldImpl.current();
    };

    return (
        <>
            <div
                ref={root}
                className="gs-sheet"
                role="listbox"
                tabIndex={-1}
                style={{ visibility: 'hidden' }}
                onKeyDown={(e) => {
                    if (e.key === 'ArrowDown') {
                        e.preventDefault();
                        setActive((a) => Math.min(a + 1, n - 1));
                    } else if (e.key === 'ArrowUp') {
                        e.preventDefault();
                        setActive((a) => Math.max(a - 1, 0));
                    } else if (e.key === 'Home') {
                        setActive(0);
                    } else if (e.key === 'End') {
                        setActive(n - 1);
                    } else if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        pick(options[active]);
                    } else if (e.key.length === 1) {
                        const i = options.findIndex(
                            (o, idx) =>
                                idx > active &&
                                o.label
                                    .toLowerCase()
                                    .startsWith(e.key.toLowerCase()),
                        );
                        const j =
                            i >= 0
                                ? i
                                : options.findIndex((o) =>
                                      o.label
                                          .toLowerCase()
                                          .startsWith(e.key.toLowerCase()),
                                  );

                        if (j >= 0) {
                            setActive(j);
                        }
                    } else if (e.key === 'Tab') {
                        requestFold();
                    }
                }}
            >
                <div ref={list} className="gs-sheet-list">
                    {options.map((o, i) => (
                        <div
                            key={`${o.value}-${i}`}
                            role="option"
                            aria-selected={o.value === current}
                            aria-disabled={o.disabled}
                            data-active={i === active}
                            className={`gs-option ${i === active ? 'gs-active' : ''} ${o.value === current ? 'gs-chosen' : ''}`}
                            onPointerEnter={() => setActive(i)}
                            onClick={() => pick(o)}
                        >
                            <span
                                className="gs-opt-text"
                                data-text={o.label || ' '}
                            >
                                {o.label || ' '}
                            </span>
                        </div>
                    ))}
                </div>
                <div
                    ref={flash}
                    className="gs-sheet-flash"
                    aria-hidden="true"
                />
            </div>
            <div ref={tail} className="gs-sheet-tail" aria-hidden="true" />
        </>
    );
}
