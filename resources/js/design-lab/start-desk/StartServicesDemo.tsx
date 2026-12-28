/**
 * The page a visitor reaches after "Start now" → Company / Individual: a studio
 * desk with one hand-drawn object per service. Opening one unfolds it into a
 * sheet with its sub-services. It fits the window, so nothing scrolls. Same
 * page for both kinds of visitor; display only, nothing is sent anywhere.
 */
import type { CSSProperties } from 'react';
import {
    useEffect,
    useEffectEvent,
    useLayoutEffect,
    useRef,
    useState,
} from 'react';
import { flushSync } from 'react-dom';
import { SERVICES } from './data';
import { Glyph } from './glyphs';
import { DeskObject } from './objects';
import './start-services.css';

const slugFromHash = () => {
    const slug = window.location.hash.slice(1);

    return SERVICES.some((service) => service.slug === slug) ? slug : null;
};

const still = () =>
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const colours = (accent: string, ink: string) =>
    ({ '--accent': accent, '--ink': ink }) as CSSProperties;

/** The transform that lays the open sheet exactly over an object on the desk. */
function over(sheet: HTMLElement, object: HTMLElement, tilt: number) {
    const from = sheet.getBoundingClientRect();
    const to = object.getBoundingClientRect();
    const x = to.left + to.width / 2 - (from.left + from.width / 2);
    const y = to.top + to.height / 2 - (from.top + from.height / 2);

    return `translate(${x}px, ${y}px) scale(${to.width / from.width}, ${to.height / from.height}) rotate(${tilt}deg)`;
}

export default function StartServicesDemo() {
    const [slug, setSlug] = useState(slugFromHash);
    const active = SERVICES.find((service) => service.slug === slug);
    const sheet = useRef<HTMLElement>(null);
    const title = useRef<HTMLHeadingElement>(null);
    const objects = useRef(new Map<string, HTMLButtonElement>());
    const previous = useRef<string | null>(null);
    const busy = useRef(false);

    /** Plays the way out of what is on screen, then shows the next thing. */
    const go = async (next: string | null) => {
        if (next === slug || busy.current) {
            return;
        }

        busy.current = true;
        const node = sheet.current;
        const object = slug ? objects.current.get(slug) : undefined;

        if (node && active && object && !still()) {
            const leaving = next
                ? node.animate(
                      [
                          { opacity: 1, transform: 'none' },
                          {
                              opacity: 0,
                              transform: 'translateX(-8%) rotate(-3deg)',
                          },
                      ],
                      { duration: 240, easing: 'ease-in', fill: 'forwards' },
                  )
                : node.animate(
                      [
                          { opacity: 1, transform: 'none' },
                          {
                              opacity: 0,
                              transform: over(node, object, active.tilt),
                          },
                      ],
                      {
                          duration: 480,
                          easing: 'cubic-bezier(0.6, 0, 0.2, 1)',
                          fill: 'forwards',
                      },
                  );
            await leaving.finished.catch(() => {});
            flushSync(() => setSlug(next));
            // The same sheet shows the next service: let go of the exit pose.
            leaving.cancel();
        } else {
            setSlug(next);
        }

        busy.current = false;
    };

    useLayoutEffect(() => {
        const from = previous.current;
        previous.current = slug;
        const node = sheet.current;
        const service = SERVICES.find((s) => s.slug === slug);

        if (!slug) {
            if (from) {
                objects.current.get(from)?.focus({ preventScroll: true });
            }

            return;
        }

        title.current?.focus({ preventScroll: true });
        const object = objects.current.get(slug);

        if (!node || !object || !service || still()) {
            return;
        }

        node.animate(
            from
                ? [
                      {
                          opacity: 0,
                          transform: 'translateX(8%) rotate(3deg)',
                      },
                      { opacity: 1, transform: 'none' },
                  ]
                : [
                      {
                          opacity: 0.4,
                          transform: over(node, object, service.tilt),
                      },
                      { opacity: 1, transform: 'none' },
                  ],
            {
                duration: from ? 420 : 620,
                easing: 'cubic-bezier(0.2, 0.9, 0.25, 1.05)',
            },
        );
    }, [slug]);

    const open = (next: string | null) => {
        if (next === slug || busy.current) {
            return;
        }

        const url = next
            ? `#${next}`
            : window.location.pathname + window.location.search;
        // Keep Inertia's history state, so Back returns to the desk.
        window.history.pushState(window.history.state, '', url);
        void go(next);
    };

    const onHistory = useEffectEvent(() => void go(slugFromHash()));

    useEffect(() => {
        const sync = () => onHistory();
        window.addEventListener('popstate', sync);
        window.addEventListener('hashchange', sync);

        return () => {
            window.removeEventListener('popstate', sync);
            window.removeEventListener('hashchange', sync);
        };
    }, []);

    return (
        <div
            className="osl-svc"
            data-open={active ? '' : undefined}
            onKeyDown={(event) => {
                if (event.key === 'Escape' && active) {
                    open(null);
                }
            }}
        >
            <svg className="osl-defs" aria-hidden="true" focusable="false">
                <filter id="osl-wobble">
                    <feTurbulence
                        type="fractalNoise"
                        baseFrequency="0.035"
                        numOctaves="2"
                        seed="4"
                    />
                    <feDisplacementMap in="SourceGraphic" scale="3.5" />
                </filter>
            </svg>

            <header className="osl-svc-header">
                <img
                    src="/images/logo/opticore-logo.webp"
                    alt="Opticore Solutions Ltd."
                    width={624}
                    height={168}
                />
            </header>

            <main className="osl-svc-main">
                <div className="osl-desk" inert={Boolean(active)}>
                    <div className="osl-intro">
                        <h1>What are we making?</h1>
                        <svg viewBox="0 0 300 20" aria-hidden="true">
                            <path
                                d="M6 12C70 4 150 16 214 8s66 0 80 2M40 17c60-5 130 0 190-4"
                                pathLength={1}
                            />
                        </svg>
                        <p>Pick one up to look inside.</p>
                    </div>

                    <ul className="osl-objects">
                        {SERVICES.map((service, index) => (
                            <li
                                key={service.slug}
                                style={{ '--i': index } as CSSProperties}
                            >
                                <button
                                    type="button"
                                    className="osl-object"
                                    ref={(node) => {
                                        if (node) {
                                            objects.current.set(
                                                service.slug,
                                                node,
                                            );
                                        }
                                    }}
                                    style={{
                                        ...colours(service.accent, service.ink),
                                        ['--tilt' as string]: `${service.tilt}deg`,
                                    }}
                                    onClick={() => open(service.slug)}
                                >
                                    <DeskObject slug={service.slug} />
                                    <span className="osl-object-name">
                                        {service.name}
                                    </span>
                                    <span className="osl-object-note">
                                        {service.note}
                                    </span>
                                </button>
                            </li>
                        ))}
                    </ul>
                </div>

                {active && (
                    <section
                        ref={sheet}
                        className="osl-sheet"
                        style={colours(active.accent, active.ink)}
                        aria-labelledby="osl-sheet-title"
                    >
                        <nav className="osl-tabs" aria-label="Services">
                            {SERVICES.map((service) => (
                                <button
                                    key={service.slug}
                                    type="button"
                                    style={colours(service.accent, service.ink)}
                                    aria-current={
                                        service.slug === active.slug
                                            ? 'page'
                                            : undefined
                                    }
                                    onClick={() => open(service.slug)}
                                >
                                    {service.short}
                                </button>
                            ))}
                        </nav>

                        <div className="osl-page" key={active.slug}>
                            <div className="osl-page-head">
                                <button
                                    type="button"
                                    className="osl-back"
                                    onClick={() => open(null)}
                                >
                                    <svg viewBox="0 0 40 24" aria-hidden="true">
                                        <path d="M36 13C26 10 16 13 5 12M13 4L4 12l10 8" />
                                    </svg>
                                    <span>desk</span>
                                </button>
                                <h1
                                    id="osl-sheet-title"
                                    ref={title}
                                    tabIndex={-1}
                                >
                                    {active.name}
                                </h1>
                                <p>{active.line}</p>
                            </div>

                            <div className="osl-items-box">
                                <ul
                                    className="osl-items"
                                    data-count={active.items.length}
                                >
                                    {active.items.map((item, index) => (
                                        <li
                                            key={item.name}
                                            style={
                                                {
                                                    '--i': index,
                                                } as CSSProperties
                                            }
                                        >
                                            <span className="osl-doodle">
                                                <Glyph name={item.glyph} />
                                                <svg
                                                    className="osl-ring"
                                                    viewBox="0 0 100 100"
                                                    aria-hidden="true"
                                                >
                                                    <path
                                                        d="M54 6C24 2 4 24 6 52s28 46 54 40 38-30 32-54S66 4 40 10"
                                                        pathLength={1}
                                                    />
                                                </svg>
                                            </span>
                                            <div>
                                                <h2>{item.name}</h2>
                                                <p>{item.line}</p>
                                            </div>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        </div>
                    </section>
                )}
            </main>
        </div>
    );
}
