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
import Jelly from './jelly';

/**
 * Drop-in replacement for <select> in the CMS: the field and its options are glass pills that bud out
 * of the field like liquid (the OSL demo's dropdown). Up to MAX_PILLS options bud out as separate pills;
 * longer lists open as one tall glass sheet that scrolls.
 */

const MAX_PILLS = 6;
const SPACE = 18; // gap between pills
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
    const many = options.length > MAX_PILLS;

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
                    many ? (
                        <Sheet
                            field={field}
                            options={options}
                            current={current}
                            onChoose={(o) => {
                                choose(o);
                                setOpen(false);
                            }}
                            onClose={() => setOpen(false)}
                        />
                    ) : (
                        <Pills
                            uid={uid}
                            field={field}
                            fold={fold}
                            options={options}
                            current={current}
                            onChoose={choose}
                            onClose={() => setOpen(false)}
                        />
                    ),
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

/** Up to six options: pills bud out of the field as one body of liquid (metaballs). */
function Pills({
    uid,
    field,
    fold: foldRef,
    options,
    current,
    onChoose,
    onClose,
}: PanelProps) {
    const root = useRef<HTMLDivElement>(null);
    const gooSvg = useRef<SVGSVGElement>(null);
    const pillEls = useRef<(HTMLButtonElement | null)[]>([]);
    const labelEls = useRef<(HTMLSpanElement | null)[]>([]);
    const want = useRef(true); // open (true) or closing (false)
    const n = options.length;
    const [done, setDone] = useState(false);
    const [jel] = useState(() => Array.from({ length: n }, () => new Jelly()));
    const requestFold = useCallback(
        () => root.current?.dispatchEvent(new Event('gs-fold')),
        [],
    );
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

    const closeRef = useRef(onClose);
    useEffect(() => {
        closeRef.current = onClose;
    });

    // The animation, ported from the demo's pillsStep / pillsDraw, for any number of pills.
    useLayoutEffect(() => {
        const btn = field.current;
        const host = root.current;
        const svg = gooSvg.current;

        if (!btn || !host || !svg) {
            return;
        }

        const filter = svg.querySelector('filter') as SVGFilterElement;
        const shapes = [
            ...svg.querySelectorAll('rect:not(.gs-goo-solo)'),
        ] as SVGRectElement[];
        const solo = svg.querySelector('.gs-goo-solo') as SVGRectElement;
        const bodyFlood = filter.querySelector('.gs-goo-body') as SVGElement;
        const E = spring();
        const P = Array.from({ length: n }, () => ({
            q: spring(),
            dy: spring(),
            qd: 7.4,
            dyd: 8,
            sep: 0,
        }));
        const recoil = Array.from({ length: n + 1 }, () => spring());
        let pace = 0;
        let chain = true;
        let together = false;
        let raf = 0;
        let last: number | null = null;
        let finished = false;

        const k = 3 / Math.max(n, 3); // the demo's timings were tuned for three pills
        const CHAIN_Q = (i: number) => 5.6 + (i / Math.max(n - 1, 1)) * 6;
        const CHAIN_QD = (i: number) => 7.4 - (i / Math.max(n - 1, 1)) * 2.8;
        const CHAIN_DY = (i: number) => 50 + (i / Math.max(n - 1, 1)) * 100;
        const CHAIN_DYD = (i: number) => 9 - (i / Math.max(n - 1, 1)) * 3.6;

        const place = () => {
            const r = btn.getBoundingClientRect();
            host.style.left = `${r.left}px`;
            host.style.top = `${r.top}px`;
            host.style.width = `${r.width}px`;
            host.style.height = `${r.height}px`;

            return r;
        };

        const draw = () => {
            const r = place();
            const size = r.height;
            const W = r.width;
            const cx = W / 2;
            const e = E.x;
            const glow =
                smoothstep(0, 0.04, e) * (1 - smoothstep(0.08, 0.16, e));
            const swell = glow * 0.06;
            const ei = (i: number) =>
                together
                    ? i / n + e * (0.2 * k)
                    : chain
                      ? i / n + 0.26 * k * clamp((e - i * 0.08 * k) / 0.6)
                      : e;
            const reachOf = (i: number) =>
                smoothstep(i / n, i / n + 0.12 * k, ei(i));
            const length = P.reduce(
                (l, _p, i) => l + reachOf(i) * (size + SPACE),
                size,
            );
            const pull = together ? reachOf(0) : 1;
            const rest = P.map((_p, i) => (i + 1) * (size + SPACE) * pull);
            const tops = rest.map((y, i) => y + P[i].dy.x);

            type Box = {
                x: number;
                y: number;
                w: number;
                h: number;
                rx?: number;
            } | null;
            const boxes: Box[] = [
                {
                    x: cx - (W * (1 + swell)) / 2,
                    y: size / 2 - (size * (1 + swell)) / 2,
                    w: W * (1 + swell),
                    h: size * (1 + swell),
                },
            ];
            const bridges: Box[] = [];
            let joinedMost = 0;

            P.forEach((p, i) => {
                const reached = together
                    ? pull > 0.01
                        ? 1
                        : 0
                    : clamp((length - rest[i]) / size);
                const filled = together
                    ? size * smoothstep(0, 0.25, pull)
                    : clamp(length - rest[i], 0, size);
                const at = i / n + 0.08 * k;
                const lobe = smoothstep(at, at + 0.08 * k, ei(i)) * reached;
                const sep = smoothstep(at + 0.04 * k, at + 0.12 * k, ei(i));
                const was = p.sep;
                p.sep = sep;

                if (was < 0.9 && sep >= 0.9 && chain) {
                    p.qd = CHAIN_QD(i);
                    p.dyd = CHAIN_DYD(i);
                    p.q.v += CHAIN_Q(i);
                    p.dy.v += CHAIN_DY(i);
                    recoil[i].v -= 2;
                } else if (was < 0.9 && sep >= 0.9) {
                    p.qd = 7.4;
                    p.q.v += 3.2;
                    recoil[i].v -= 2;
                }

                const q = p.q.x;
                const bulge = 1 + lobe * (1 - sep) * 0.1;
                joinedMost = Math.max(joinedMost, lobe * (1 - sep));
                const w = W * bulge * (1 - q * 0.05);
                const h = size * bulge * (1 + q * 0.32);
                boxes.push(
                    filled > 0.5
                        ? filled < size
                            ? {
                                  x: cx - W / 2,
                                  y: tops[i],
                                  w: W,
                                  h: filled,
                                  rx: Math.min(filled, size) / 2,
                              }
                            : {
                                  x: cx - w / 2,
                                  y: tops[i] + size / 2 - h / 2,
                                  w,
                                  h,
                              }
                        : null,
                );
                const yA = i === 0 ? size : tops[i - 1] + size;
                const yB = tops[i];
                const mid =
                    (W / 2) * (0.86 - lobe * 0.42) * Math.pow(1 - sep, 1.4);
                const yEnd = Math.min(yB + size * 0.5, tops[i] + filled);
                bridges.push(
                    filled > 0.5 && mid > 0.4
                        ? {
                              x: cx - Math.min(mid, W / 2),
                              y: yA - size * 0.5,
                              w: Math.min(mid, W / 2) * 2,
                              h: yEnd - (yA - size * 0.5),
                              rx: Math.min(mid, size / 2),
                          }
                        : null,
                );

                const el = pillEls.current[i];
                const lab = labelEls.current[i];

                if (el && lab) {
                    const shownNow = e > 0.04 && (lobe > 0.01 || reached > 0);
                    el.style.visibility = shownNow ? 'visible' : 'hidden';
                    el.style.height = `${size}px`;
                    el.style.top = `${tops[i]}px`;
                    const ready = sep > 0.9 && want.current;
                    el.style.pointerEvents = ready ? 'auto' : 'none';
                    el.tabIndex = ready ? 0 : -1;
                    const show = smoothstep(
                        at + 0.02 * k,
                        at + 0.09 * k,
                        ei(i),
                    );
                    const sharp = smoothstep(
                        at + 0.07 * k,
                        at + 0.14 * k,
                        ei(i),
                    );
                    lab.style.opacity = show < 0.999 ? show.toFixed(3) : '';
                    const blur = (1 - sharp) * 6;
                    lab.style.filter =
                        blur > 0.05 ? `blur(${blur.toFixed(2)}px)` : '';
                }
            });

            boxes.forEach((b, i) => {
                if (b) {
                    const rc = recoil[i].x * size * 0.06;
                    b.h += rc;
                    b.y -= rc / 2;
                    b.w -= rc * 0.5;
                    b.x += rc * 0.25;
                }
            });

            const setRect = (rEl: SVGRectElement, b: Box) => {
                if (!b || b.w < 0.5 || b.h < 0.5) {
                    rEl.setAttribute('width', '0');
                    rEl.setAttribute('height', '0');

                    return;
                }

                rEl.setAttribute('x', b.x.toFixed(2));
                rEl.setAttribute('y', b.y.toFixed(2));
                rEl.setAttribute('width', b.w.toFixed(2));
                rEl.setAttribute('height', b.h.toFixed(2));
                rEl.setAttribute(
                    'rx',
                    (b.rx ?? Math.min(b.w, b.h) / 2).toFixed(2),
                );
            };
            // the pills are jelly: press, drag like a rubber band, swing free on release
            let held = -1;
            P.forEach((p, i) => {
                const J = jel[i];
                const b = boxes[i + 1];
                const el = pillEls.current[i];

                if (!el) {
                    return;
                }

                if (b && p.sep > 0.9 && (J.awake || J.displaced)) {
                    const cxp = b.x + b.w / 2 + J.nx;
                    const cyp = b.y + b.h / 2 + J.ny;
                    b.w *= J.scaleX;
                    b.h *= J.scaleY;
                    b.x = cxp - b.w / 2;
                    b.y = cyp - b.h / 2;
                    el.style.translate = `${J.nx.toFixed(2)}px ${J.ny.toFixed(2)}px`;
                    el.style.scale = `${J.cScaleX.toFixed(4)} ${J.cScaleY.toFixed(4)}`;

                    // a pill that is held is drawn on its own, so it never merges with its neighbours
                    if (J.displaced && held < 0) {
                        held = i;
                    }
                } else {
                    el.style.translate = '';
                    el.style.scale = '';
                }
            });
            setRect(solo, held >= 0 ? boxes[held + 1] : null);

            if (held >= 0) {
                boxes[held + 1] = null;
            }

            boxes.forEach((b, i) => setRect(shapes[i], b));
            bridges.forEach((b, i) => setRect(shapes[boxes.length + i], b));

            bodyFlood.setAttribute(
                'flood-opacity',
                Math.min(0.2 + 0.45 * glow + 0.4 * joinedMost, 0.7).toFixed(3),
            );
            const lastBottom = n * (size + SPACE) + size;
            filter.setAttribute('x', String(-W * 0.6));
            filter.setAttribute('y', String(-size * 3));
            filter.setAttribute('width', String(W * 2.2));
            filter.setAttribute('height', String(lastBottom + size * 7));

            // the field's own glass steps aside while the liquid body draws it
            const on = want.current || E.x > 0.004 || E.v !== 0;
            btn.classList.toggle('gs-goo-on', on);
            const value = btn.querySelector('.gs-value') as HTMLElement | null;
            const chev = btn.querySelector('.gs-chevron') as HTMLElement | null;

            [value, chev].forEach((el) => {
                if (el) {
                    el.style.filter =
                        glow * 5 > 0.05
                            ? `blur(${(glow * 5).toFixed(2)}px)`
                            : '';
                    el.style.opacity =
                        glow > 0.01 ? (1 - glow * 0.6).toFixed(3) : '';
                }
            });
        };

        const loop = (now: number) => {
            const dt = last === null ? 0 : Math.min((now - last) / 1000, 0.05);
            last = now;

            const sizeNow = btn.getBoundingClientRect().height;
            const stamp = performance.now();
            jel.forEach((j) => j.update(dt, stamp, sizeNow));

            for (let left = dt; left > 0; left -= 1 / 240) {
                const t = Math.min(left, 1 / 240);
                const span = together
                    ? 0.7
                    : chain
                      ? 1.0
                      : want.current
                        ? 1.6
                        : 1.25;
                pace = want.current
                    ? Math.min(pace + t / span, 1)
                    : Math.max(pace - t / span, 0);

                if (
                    (pace === 0 && E.x < 0.003) ||
                    (pace === 1 && E.x > 0.997)
                ) {
                    together = chain = false;
                }

                step(E, pace, 90, 19, t);
                P.forEach((p) => {
                    step(p.q, 0, 280, p.qd, t);
                    step(p.dy, 0, 170, p.dyd, t);
                });
                recoil.forEach((r) => step(r, 0, 105, 5.7, t));
            }

            draw();

            if (
                !want.current &&
                pace === 0 &&
                E.x < 0.003 &&
                Math.abs(E.v) < 0.05 &&
                !finished
            ) {
                finished = true;
                btn.classList.remove('gs-goo-on');
                closeRef.current();
                setDone(true);

                return;
            }

            raf = requestAnimationFrame(loop);
        };

        // A close request (choosing, or the field clicked again) folds the pills back together.
        const fold = () => {
            if (want.current) {
                want.current = false;
                chain = false;

                if (E.x > 0.97) {
                    together = true;
                }
            }
        };
        host.addEventListener('gs-fold', fold);
        const relayout = () => draw();
        window.addEventListener('resize', relayout);
        window.addEventListener('scroll', relayout, true);

        // Keep the field in view so the whole body has room below it.
        const r0 = btn.getBoundingClientRect();
        const needed = n * (r0.height + SPACE) + r0.height + 24;

        if (r0.bottom + needed - r0.height > window.innerHeight) {
            btn.scrollIntoView({
                block: 'center',
                behavior: 'instant' as ScrollBehavior,
            });
        }

        draw();
        raf = requestAnimationFrame(loop);

        return () => {
            cancelAnimationFrame(raf);
            host.removeEventListener('gs-fold', fold);
            window.removeEventListener('resize', relayout);
            window.removeEventListener('scroll', relayout, true);
            btn.classList.remove('gs-goo-on');
            const value = btn.querySelector('.gs-value') as HTMLElement | null;
            const chev = btn.querySelector('.gs-chevron') as HTMLElement | null;
            [value, chev].forEach((el) => {
                if (el) {
                    el.style.filter = '';
                    el.style.opacity = '';
                }
            });
        };
    }, [field, n, jel]);

    void done;

    const pick = (o: Opt) => {
        if (o.disabled) {
            return;
        }

        want.current = false;
        root.current?.dispatchEvent(new Event('gs-fold'));
        // the choice is announced at once; the pills fold back into the field as it closes
        onChoose(o);
    };

    return (
        <div ref={root} className="gs-pills" role="listbox">
            <svg ref={gooSvg} className="gs-goo" aria-hidden="true">
                <defs>
                    <filter
                        id={`gsGoo${uid}`}
                        filterUnits="userSpaceOnUse"
                        colorInterpolationFilters="sRGB"
                    >
                        <feGaussianBlur
                            in="SourceAlpha"
                            stdDeviation="5"
                            result="b"
                        />
                        <feColorMatrix
                            in="b"
                            type="matrix"
                            values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 22 -10"
                            result="goo"
                        />
                        <feMorphology
                            in="goo"
                            operator="erode"
                            radius="0.8"
                            result="core"
                        />
                        <feComposite
                            in="goo"
                            in2="core"
                            operator="out"
                            result="rimA"
                        />
                        <feFlood floodColor="#fff" floodOpacity=".6" />
                        <feComposite in2="rimA" operator="in" result="rim" />
                        <feOffset in="goo" dy="1.2" result="down" />
                        <feComposite
                            in="goo"
                            in2="down"
                            operator="out"
                            result="topA"
                        />
                        <feFlood floodColor="#fff" floodOpacity=".45" />
                        <feComposite in2="topA" operator="in" result="top" />
                        <feFlood
                            className="gs-goo-body"
                            floodColor="#fff"
                            floodOpacity=".2"
                        />
                        <feComposite in2="goo" operator="in" result="body" />
                        <feGaussianBlur in="goo" stdDeviation="7" result="sb" />
                        <feOffset in="sb" dy="7" result="so" />
                        <feFlood floodColor="#14141a" floodOpacity=".15" />
                        <feComposite in2="so" operator="in" result="sh" />
                        <feComposite
                            in="sh"
                            in2="goo"
                            operator="out"
                            result="shadow"
                        />
                        <feMerge>
                            <feMergeNode in="shadow" />
                            <feMergeNode in="body" />
                            <feMergeNode in="rim" />
                            <feMergeNode in="top" />
                        </feMerge>
                    </filter>
                </defs>
                <g filter={`url(#gsGoo${uid})`}>
                    {Array.from({ length: n * 2 + 1 }, (_, i) => (
                        <rect key={i} />
                    ))}
                </g>
                <g filter={`url(#gsGoo${uid})`}>
                    <rect className="gs-goo-solo" />
                </g>
            </svg>
            {options.map((o, i) => (
                <button
                    key={`${o.value}-${i}`}
                    ref={(el) => {
                        pillEls.current[i] = el;
                    }}
                    type="button"
                    role="option"
                    aria-selected={o.value === current}
                    disabled={o.disabled}
                    tabIndex={-1}
                    className={`gs-pill gs-glossy ${o.value === current ? 'gs-chosen' : ''}`}
                    onClick={() => {
                        // a drag that ended well outside the pill cancels its click
                        if (jel[i].cancelled) {
                            jel[i].cancelled = false;

                            return;
                        }

                        pick(o);
                    }}
                    onPointerEnter={(e) => {
                        const J = jel[i];
                        const el = e.currentTarget;
                        const r = el.getBoundingClientRect();
                        J.over = true;
                        J.mx = e.clientX - (r.left + r.width / 2 - J.nx);
                        J.my = e.clientY - (r.top + r.height / 2 - J.ny);
                        J.enter(J.mx);
                    }}
                    onPointerLeave={() => {
                        jel[i].over = false;
                    }}
                    onPointerDown={(e) => {
                        if (e.button !== 0) {
                            return;
                        }

                        const J = jel[i];
                        const el = e.currentTarget;
                        const r = el.getBoundingClientRect();
                        J.press(
                            e.clientX - (r.left + r.width / 2 - J.nx),
                            e.clientY - (r.top + r.height / 2 - J.ny),
                            el.offsetWidth,
                        );

                        try {
                            el.setPointerCapture(e.pointerId);
                        } catch {
                            // the pointer may already be gone
                        }
                    }}
                    onPointerUp={(e) => {
                        const J = jel[i];
                        const el = e.currentTarget;
                        const r = el.getBoundingClientRect();
                        J.release(
                            e.clientX - (r.left + r.width / 2 - J.nx),
                            e.clientY - (r.top + r.height / 2 - J.ny),
                            el.offsetWidth,
                            el.offsetHeight,
                        );
                    }}
                    onPointerCancel={(e) => {
                        const el = e.currentTarget;
                        jel[i].release(0, 0, el.offsetWidth, el.offsetHeight);
                    }}
                    onKeyDown={(e) => {
                        if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') {
                            return;
                        }

                        e.preventDefault();
                        const to = i + (e.key === 'ArrowDown' ? 1 : -1);
                        (to < 0
                            ? field.current
                            : pillEls.current[Math.min(to, n - 1)]
                        )?.focus({ preventScroll: true });
                    }}
                    onPointerMove={(e) => {
                        const r = e.currentTarget.getBoundingClientRect();
                        jel[i].mx =
                            e.clientX - (r.left + r.width / 2 - jel[i].nx);
                        jel[i].my =
                            e.clientY - (r.top + r.height / 2 - jel[i].ny);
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
                    <span
                        ref={(el) => {
                            labelEls.current[i] = el;
                        }}
                        className="gs-pill-label"
                    >
                        {o.label || ' '}
                    </span>
                </button>
            ))}
        </div>
    );
}

/** More than six options: one tall glass sheet that scrolls, in the same style. */
function Sheet({ field, options, current, onChoose, onClose }: PanelProps) {
    const root = useRef<HTMLDivElement>(null);
    const [active, setActive] = useState(
        Math.max(
            0,
            options.findIndex((o) => o.value === current),
        ),
    );
    const [box, setBox] = useState<{
        left: number;
        top: number;
        width: number;
        max: number;
        up: boolean;
    } | null>(null);
    useDismiss(field, root, onClose);

    useLayoutEffect(() => {
        const place = () => {
            const r = field.current?.getBoundingClientRect();

            if (!r) {
                return;
            }

            const below = window.innerHeight - r.bottom - 16;
            const above = r.top - 16;
            const up = below < 260 && above > below;
            setBox({
                left: r.left,
                width: r.width,
                top: up ? r.top - 10 : r.bottom + 10,
                max: Math.max(
                    180,
                    Math.min(up ? above : below, window.innerHeight * 0.6),
                ),
                up,
            });
        };
        place();
        window.addEventListener('resize', place);
        window.addEventListener('scroll', place, true);

        return () => {
            window.removeEventListener('resize', place);
            window.removeEventListener('scroll', place, true);
        };
    }, [field]);

    useEffect(() => {
        root.current
            ?.querySelector<HTMLElement>('[data-active="true"]')
            ?.scrollIntoView({ block: 'nearest' });
        root.current?.focus({ preventScroll: true });
    }, [active, box]);

    if (!box) {
        return null;
    }

    return (
        <div
            ref={root}
            className="gs-sheet"
            role="listbox"
            tabIndex={-1}
            style={{
                left: box.left,
                width: Math.max(box.width, 220),
                maxHeight: box.max,
                ...(box.up
                    ? { bottom: window.innerHeight - box.top }
                    : { top: box.top }),
            }}
            onKeyDown={(e) => {
                if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setActive((a) => Math.min(a + 1, options.length - 1));
                } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setActive((a) => Math.max(a - 1, 0));
                } else if (e.key === 'Home') {
                    setActive(0);
                } else if (e.key === 'End') {
                    setActive(options.length - 1);
                } else if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onChoose(options[active]);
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
                    onClose();
                }
            }}
        >
            {options.map((o, i) => (
                <div
                    key={`${o.value}-${i}`}
                    role="option"
                    aria-selected={o.value === current}
                    aria-disabled={o.disabled}
                    data-active={i === active}
                    className={`gs-option ${i === active ? 'gs-active' : ''} ${o.value === current ? 'gs-chosen' : ''}`}
                    onPointerEnter={() => setActive(i)}
                    onClick={() => onChoose(o)}
                >
                    {o.label || ' '}
                </div>
            ))}
        </div>
    );
}
