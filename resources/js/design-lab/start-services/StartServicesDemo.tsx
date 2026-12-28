/**
 * The page a visitor reaches after "Start now" → Company / Individual: a
 * headline over a grid of tiles, one per service. A tile grows into its
 * sub-services. It fits the window. Same page for both kinds of visitor;
 * display only, nothing is sent anywhere.
 */
import type { CSSProperties } from 'react';
import { ArrowLeft, ArrowUpRight } from 'lucide-react';
import {
    useEffect,
    useEffectEvent,
    useLayoutEffect,
    useRef,
    useState,
} from 'react';
import { flushSync } from 'react-dom';
import { Art } from './art';
import { SERVICES } from './data';
import './start-services.css';

const TOTAL = SERVICES.reduce((sum, service) => sum + service.items.length, 0);

const slugFromHash = () => {
    const slug = window.location.hash.slice(1);

    return SERVICES.some((service) => service.slug === slug) ? slug : null;
};

const still = () =>
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The part of the sheet that lies over a tile, as a clip. */
function over(sheet: HTMLElement, tile: HTMLElement) {
    const a = sheet.getBoundingClientRect();
    const b = tile.getBoundingClientRect();

    return `inset(${b.top - a.top}px ${a.right - b.right}px ${a.bottom - b.bottom}px ${b.left - a.left}px round 20px)`;
}

const FULL = 'inset(0px 0px 0px 0px round 20px)';
const TIMING = { duration: 650, easing: 'cubic-bezier(0.7, 0, 0.15, 1)' };

export default function StartServicesDemo() {
    const [slug, setSlug] = useState(slugFromHash);
    const active = SERVICES.find((service) => service.slug === slug);
    const sheet = useRef<HTMLElement>(null);
    const title = useRef<HTMLHeadingElement>(null);
    const tiles = useRef(new Map<string, HTMLButtonElement>());
    const previous = useRef<string | null>(null);
    const closing = useRef(false);

    const show = async (next: string | null) => {
        if (next === slug || closing.current) {
            return;
        }

        const node = sheet.current;
        const tile = slug ? tiles.current.get(slug) : undefined;

        if (!next && node && tile && !still()) {
            closing.current = true;
            const shrink = node.animate(
                [
                    { clipPath: FULL, opacity: 1 },
                    { clipPath: over(node, tile), opacity: 0 },
                ],
                { ...TIMING, fill: 'forwards' },
            );
            await shrink.finished.catch(() => {});
            flushSync(() => setSlug(null));
            closing.current = false;
        } else if (next && slug && node?.firstElementChild && !still()) {
            closing.current = true;
            const leave = node.firstElementChild.animate(
                [{}, { opacity: 0, transform: 'translateY(-0.75rem)' }],
                { duration: 200, easing: 'ease-in', fill: 'forwards' },
            );
            await leave.finished.catch(() => {});
            flushSync(() => setSlug(next));
            closing.current = false;
        } else {
            setSlug(next);
        }
    };

    const open = (next: string | null) => {
        if (next === slug) {
            return;
        }

        const url = next
            ? `#${next}`
            : window.location.pathname + window.location.search;
        // Keep Inertia's history state, so Back closes the service.
        window.history.pushState(window.history.state, '', url);
        void show(next);
    };

    const onHistory = useEffectEvent(() => void show(slugFromHash()));

    useEffect(() => {
        // Back and Forward within this page are ours: left to Inertia they
        // would remount it instead of animating.
        const here = window.location.pathname;
        const travel = (event: PopStateEvent) => {
            if (window.location.pathname === here) {
                event.stopImmediatePropagation();
                onHistory();
            }
        };
        const escape = (event: KeyboardEvent) => {
            if (event.key === 'Escape' && window.location.hash) {
                window.history.pushState(window.history.state, '', here);
                onHistory();
            }
        };
        window.addEventListener('popstate', travel, { capture: true });
        window.addEventListener('keydown', escape);

        return () => {
            window.removeEventListener('popstate', travel, { capture: true });
            window.removeEventListener('keydown', escape);
        };
    }, []);

    useLayoutEffect(() => {
        const from = previous.current;
        previous.current = slug;

        if (!slug) {
            if (from) {
                tiles.current.get(from)?.focus({ preventScroll: true });
            }

            return;
        }

        title.current?.focus({ preventScroll: true });
        const node = sheet.current;
        const tile = tiles.current.get(slug);

        if (!from && node && tile && !still()) {
            node.animate(
                [{ clipPath: over(node, tile) }, { clipPath: FULL }],
                TIMING,
            );
        }
    }, [slug]);

    const tile = (index: number) => {
        const service = SERVICES[index];

        return (
            <button
                type="button"
                className="osl-tile"
                data-tile={service.slug}
                style={{ '--i': index } as CSSProperties}
                ref={(node) => {
                    if (node) {
                        tiles.current.set(service.slug, node);
                    }
                }}
                onClick={() => open(service.slug)}
            >
                <span className="osl-tile-name">{service.name}</span>
                <span className="osl-tile-line">{service.line}</span>
                <span className="osl-tile-go" aria-hidden="true">
                    <ArrowUpRight />
                </span>
                <Art slug={service.slug} />
            </button>
        );
    };

    return (
        <div className="osl-bento">
            <header className="osl-nav">
                <img
                    src="/images/logo/opticore-logo.webp"
                    alt="Opticore Solutions Ltd."
                    width={624}
                    height={168}
                />
                <nav aria-label="Services">
                    {SERVICES.map((service) => (
                        <button
                            key={service.slug}
                            type="button"
                            aria-current={
                                service.slug === slug ? 'page' : undefined
                            }
                            onClick={() => open(service.slug)}
                        >
                            {service.short}
                        </button>
                    ))}
                </nav>
                <a href="/old-web/contact" className="osl-btn">
                    Contact us
                </a>
            </header>

            <main className="osl-body">
                <div className="osl-home" inert={Boolean(active)}>
                    <div className="osl-hero">
                        <h1>
                            {[
                                ['Ideas', 'deserve', 'to', 'be'],
                                ['seen,', 'felt', 'and', 'remembered'],
                            ].map((words, line) => (
                                <span className="osl-line" key={line}>
                                    {words.map((word, i) => (
                                        <span
                                            className="osl-word"
                                            key={word}
                                            style={
                                                {
                                                    '--w': line * 4 + i,
                                                } as CSSProperties
                                            }
                                        >
                                            <span>{word}</span>{' '}
                                        </span>
                                    ))}
                                </span>
                            ))}
                        </h1>
                        <p>
                            Design, marketing, video, 3D and web from one team.
                            Pick a service to see what it includes.
                        </p>
                    </div>

                    <div className="osl-grid">
                        {tile(0)}
                        {tile(2)}
                        {tile(3)}
                        {tile(4)}
                        <a
                            className="osl-tile"
                            data-tile="count"
                            href="/old-web/contact"
                            style={{ '--i': 5 } as CSSProperties}
                        >
                            <span
                                className="osl-count"
                                style={{ '--total': TOTAL } as CSSProperties}
                                aria-hidden="true"
                            />
                            <span className="osl-sr">{TOTAL}</span>
                            <span className="osl-tile-line">
                                services across five disciplines
                            </span>
                            <span className="osl-tile-name">
                                Not sure? Ask us
                            </span>
                        </a>
                        {tile(1)}
                    </div>
                </div>

                {active && (
                    <section
                        ref={sheet}
                        className="osl-sheet"
                        data-tile={active.slug}
                        aria-labelledby="osl-sheet-title"
                    >
                        <div className="osl-sheet-in" key={active.slug}>
                            <div className="osl-sheet-head">
                                <button
                                    type="button"
                                    className="osl-back"
                                    onClick={() => open(null)}
                                >
                                    <ArrowLeft aria-hidden="true" />
                                    All services
                                </button>
                                <h2
                                    id="osl-sheet-title"
                                    ref={title}
                                    tabIndex={-1}
                                >
                                    {active.name}
                                </h2>
                                <p>{active.line}</p>
                                <Art slug={active.slug} />
                            </div>
                            <ul data-count={active.items.length}>
                                {active.items.map((item, i) => (
                                    <li
                                        key={item.name}
                                        style={{ '--i': i } as CSSProperties}
                                    >
                                        <h3>{item.name}</h3>
                                        <p>{item.line}</p>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    </section>
                )}
            </main>
        </div>
    );
}
