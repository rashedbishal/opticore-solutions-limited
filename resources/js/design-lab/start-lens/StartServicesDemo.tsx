/**
 * The page a visitor reaches after "Start now" → Company / Individual. Five
 * services orbit a lens; choosing one moves the lens aside (to the bottom on
 * upright screens) and opens a beam of light holding its sub-services. It fits
 * the window. Same page for both kinds of visitor; display only.
 */
import type { CSSProperties } from 'react';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { SERVICES } from './data';
import { layout } from './layout';
import { Lens } from './Lens';
import './start-services.css';

const COUNT = SERVICES.length;

const indexFromHash = () =>
    SERVICES.findIndex((s) => s.slug === window.location.hash.slice(1));

export default function StartServicesDemo() {
    const [active, setActive] = useState(indexFromHash);
    const [hover, setHover] = useState(-1);
    const [box, setBox] = useState<{ w: number; h: number } | null>(null);
    const stage = useRef<HTMLElement>(null);
    const title = useRef<HTMLHeadingElement>(null);
    const names = useRef<(HTMLButtonElement | null)[]>([]);
    const last = useRef(active);
    const wheeled = useRef(0);
    const service = SERVICES[active];

    const at = box ? layout(box, COUNT, active) : null;

    const open = (next: number) => {
        if (next === active) {
            return;
        }

        const url =
            next < 0
                ? window.location.pathname + window.location.search
                : `#${SERVICES[next].slug}`;
        // Keep Inertia's history state, so Back returns to all services.
        window.history.pushState(window.history.state, '', url);
        setActive(next);
    };

    const onHistory = useEffectEvent(() => setActive(indexFromHash()));

    useEffect(() => {
        const sync = () => onHistory();
        // Back and Forward within this page are ours. Left to Inertia they
        // would remount it, and the lens would jump instead of turning.
        const here = window.location.pathname;
        const travel = (event: PopStateEvent) => {
            if (window.location.pathname === here) {
                event.stopImmediatePropagation();
                onHistory();
            }
        };
        window.addEventListener('popstate', travel, { capture: true });
        window.addEventListener('hashchange', sync);
        const observer = new ResizeObserver(([entry]) =>
            setBox({
                w: entry.contentRect.width,
                h: entry.contentRect.height,
            }),
        );
        observer.observe(stage.current!);

        return () => {
            window.removeEventListener('popstate', travel, { capture: true });
            window.removeEventListener('hashchange', sync);
            observer.disconnect();
        };
    }, []);

    // Focus follows: into the panel on opening, back to the name on closing.
    useEffect(() => {
        // Also after switching, when the focused heading has been replaced:
        // otherwise the keys would have nowhere to go.
        const lost = document.activeElement === document.body;

        if (active >= 0 && (last.current < 0 || lost)) {
            title.current?.focus({ preventScroll: true });
        } else if (active < 0 && last.current >= 0) {
            names.current[last.current]?.focus({ preventScroll: true });
        }

        last.current = active;
    }, [active]);

    const step = (by: number) => open((active + by + COUNT) % COUNT);

    // The mark on the lens points at the name under the pointer, else the chosen.
    const aimed = hover >= 0 ? hover : active;
    const aim = at && aimed >= 0 ? at.angles[aimed] : -90;

    return (
        <div
            className="osl-lens"
            data-open={service ? '' : undefined}
            data-shape={at?.wide === false ? 'upright' : 'wide'}
            style={{ '--c': service?.color ?? '#2452D9' } as CSSProperties}
            onKeyDown={(event) => {
                if (active < 0) {
                    return;
                }

                if (event.key === 'Escape') {
                    open(-1);
                } else if (/^Arrow(Down|Right)$/.test(event.key)) {
                    event.preventDefault();
                    step(1);
                } else if (/^Arrow(Up|Left)$/.test(event.key)) {
                    event.preventDefault();
                    step(-1);
                }
            }}
            onWheel={(event) => {
                if (active >= 0 && event.timeStamp - wheeled.current > 700) {
                    wheeled.current = event.timeStamp;
                    step(event.deltaY > 0 ? 1 : -1);
                }
            }}
            onPointerMove={(event) => {
                const style = event.currentTarget.style;
                const x = event.clientX / window.innerWidth - 0.5;
                const y = event.clientY / window.innerHeight - 0.5;
                style.setProperty('--px', `${x * 14}px`);
                style.setProperty('--py', `${y * 14}px`);
            }}
        >
            <header className="osl-head">
                <img
                    src="/images/logo/opticore-logo.webp"
                    alt="Opticore Solutions Ltd."
                    width={624}
                    height={168}
                />
            </header>

            <main
                ref={stage}
                className="osl-stage"
                style={
                    at
                        ? ({
                              '--cx': `${at.cx}px`,
                              '--cy': `${at.cy}px`,
                              '--r': `${at.r}px`,
                              '--R': `${at.R}px`,
                          } as CSSProperties)
                        : undefined
                }
            >
                {at && box && (
                    <>
                        {service && (
                            <Beam
                                key={at.wide ? 'wide' : 'upright'}
                                box={box}
                                at={at}
                            />
                        )}

                        <button
                            type="button"
                            className="osl-eye"
                            onClick={() => open(-1)}
                            disabled={!service}
                            aria-label="Back to all services"
                        >
                            <Lens aim={aim} turn={(active + 1) * 72} />
                        </button>

                        <nav aria-label="Services">
                            {SERVICES.map((item, i) => (
                                <button
                                    key={item.slug}
                                    ref={(node) => {
                                        names.current[i] = node;
                                    }}
                                    type="button"
                                    className="osl-name"
                                    style={
                                        {
                                            '--a': `${at.angles[i]}deg`,
                                            '--dot': item.color,
                                            '--i': i,
                                        } as CSSProperties
                                    }
                                    aria-current={
                                        i === active ? 'page' : undefined
                                    }
                                    onClick={() => open(i)}
                                    onPointerEnter={() => setHover(i)}
                                    onPointerLeave={() => setHover(-1)}
                                    onFocus={() => setHover(i)}
                                    onBlur={() => setHover(-1)}
                                >
                                    <span>
                                        {service && !at.wide
                                            ? item.short
                                            : item.name}
                                    </span>
                                </button>
                            ))}
                        </nav>

                        <h1 className="osl-ask">
                            What can we bring into focus?
                        </h1>

                        {service && (
                            <section
                                key={service.slug}
                                className="osl-panel"
                                style={
                                    at.wide
                                        ? { left: at.panel.left }
                                        : { height: at.panel.top }
                                }
                                aria-labelledby="osl-panel-title"
                            >
                                <div className="osl-panel-head">
                                    <h2
                                        id="osl-panel-title"
                                        ref={title}
                                        tabIndex={-1}
                                    >
                                        {service.name}
                                    </h2>
                                    <p>{service.line}</p>
                                    <button
                                        type="button"
                                        className="osl-close"
                                        aria-label="Back to all services"
                                        onClick={() => open(-1)}
                                    >
                                        <svg
                                            viewBox="0 0 24 24"
                                            aria-hidden="true"
                                        >
                                            <path d="M6 6l12 12M18 6L6 18" />
                                        </svg>
                                    </button>
                                </div>
                                <ul data-count={service.items.length}>
                                    {service.items.map((item, i) => (
                                        <li
                                            key={item.name}
                                            style={
                                                { '--i': i } as CSSProperties
                                            }
                                        >
                                            <h3>{item.name}</h3>
                                            <p>{item.line}</p>
                                        </li>
                                    ))}
                                </ul>
                            </section>
                        )}
                    </>
                )}
            </main>
        </div>
    );
}

/** Light from the lens, widening to hold the panel. */
function Beam({
    box: { w, h },
    at,
}: {
    box: { w: number; h: number };
    at: ReturnType<typeof layout>;
}) {
    const { cx, cy, wide, panel } = at;
    // the two ends of the opening, and the far corners between them
    const [a, b, far] = wide
        ? [`${panel.left} 0`, `${panel.left} ${h}`, `L${w} 0L${w} ${h}`]
        : [`0 ${panel.top}`, `${w} ${panel.top}`, `L0 0L${w} 0`];

    return (
        <svg
            className="osl-beam"
            width={w}
            height={h}
            aria-hidden="true"
            style={{ transformOrigin: `${cx}px ${cy}px` }}
        >
            <defs>
                <linearGradient
                    id="osl-beam-fill"
                    gradientUnits="userSpaceOnUse"
                    x1={cx}
                    y1={cy}
                    x2={wide ? w : cx}
                    y2={wide ? cy : 0}
                >
                    <stop offset="0" className="osl-beam-near" />
                    <stop offset="1" className="osl-beam-far" />
                </linearGradient>
            </defs>
            <path
                fill="url(#osl-beam-fill)"
                d={`M${cx} ${cy}L${a}${far}L${b}Z`}
            />
            <path className="osl-beam-edge" d={`M${a}L${cx} ${cy}L${b}`} />
        </svg>
    );
}
