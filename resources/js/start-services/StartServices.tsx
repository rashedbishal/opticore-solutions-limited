/**
 * The page a visitor reaches after "Start now" → Company / Individual: a
 * grid of tiles, one per service, filling the window. A tile grows into its
 * sub-services and shrinks back into its place. Same page for both kinds of
 * visitor; display only, nothing is sent anywhere.
 */
import type { Service } from './data';
import type { CSSProperties } from 'react';
import { Link, usePage } from '@inertiajs/react';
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
import { themeOf } from './data';
import { fit, useBox } from './fit';
import './start-services.css';

const slugFromHash = (services: Service[]) => {
    const slug = window.location.hash.slice(1);

    return services.some((service) => service.slug === slug) ? slug : null;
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

/**
 * How many drawings tell their story at once. The rest rest on their finished
 * picture and only drift, which costs next to nothing, so 100 services run as
 * lightly as eight. The turns move on every few seconds.
 */
const PLAYING = 8;
const TURN = 11000;

const clamp = (low: number, value: number, high: number) =>
    Math.min(Math.max(value, low), high);

/**
 * The sizes a tile of this many pixels uses. Text is never under 12px while
 * the tile has room for it; only very crowded pages go smaller.
 */
function scale(width: number, height: number) {
    const u = clamp(0, Math.min(width / 300, height / 230), 3);
    const small = Math.min(12, width / 6.5, height / 6);

    return {
        name: clamp(small, 24 * u, 72),
        line: clamp(12, 14.5 * u, 40),
        pad: clamp(Math.min(4, width / 20), 20 * u, 56),
        // The line under the name, and the arrow, need a roomy tile.
        roomy: width >= 165 && height >= 150,
        arrow: width >= 110 && height >= 80,
        art: height >= 28 && width >= 28,
    };
}

export default function StartServices() {
    const { services = [] } = usePage<{ services?: Service[] }>().props;
    const [slug, setSlug] = useState(() => slugFromHash(services));
    const activeIndex = services.findIndex((service) => service.slug === slug);
    const active = services[activeIndex];
    // The contact tile counts too.
    const count = services.length + 1;
    const grid = useRef<HTMLDivElement>(null);
    const list = useRef<HTMLUListElement>(null);
    const box = useBox(grid, count);
    const room = useBox(list, slug);
    const gap = Math.round(
        clamp(2, Math.min(box.width, box.height) / 8 / count + 2, 16),
    );
    // Five services keep their hand-arranged bento.
    const bento = services.length === 5;
    const upright = box.height > box.width;
    const tileFit = bento
        ? {
              width: (box.width - gap * (upright ? 1 : 3)) / (upright ? 2 : 4),
              height:
                  (box.height - gap * (upright ? 3 : 1)) / (upright ? 4 : 2),
          }
        : fit(count, box, gap, 1.25);
    const size = scale(tileFit.width, tileFit.height);
    const items = active?.items.length ?? 0;
    const rowGap = Math.round(clamp(2, room.height / 6 / (items + 1), 16));
    const rows = fit(items, room, rowGap, 1.9);
    const su = clamp(0, Math.min(rows.width / 340, rows.height / 190), 3);

    const [turn, setTurn] = useState(0);
    const crowded = count > PLAYING;
    useEffect(() => {
        if (!crowded || slug) {
            return;
        }

        const timer = window.setInterval(() => setTurn((t) => t + 1), TURN);

        return () => window.clearInterval(timer);
    }, [crowded, slug]);
    const plays = (index: number) =>
        !crowded ||
        (index - turn * PLAYING + services.length * PLAYING * (turn + 1)) %
            services.length <
            PLAYING;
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
                    // Solid almost to the end: it closes over the page, which
                    // has stayed in place, then melts into its own tile.
                    { opacity: 1, offset: 0.7 },
                    { clipPath: over(node, tile), opacity: 0 },
                ],
                { ...TIMING, fill: 'forwards' },
            );
            await shrink.finished.catch(() => {});
            flushSync(() => setSlug(null));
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

    const onHistory = useEffectEvent(() => void show(slugFromHash(services)));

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
                window.history.pushState(
                    window.history.state,
                    '',
                    here + window.location.search,
                );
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

    return (
        <div className="osl-bento">
            <header className="osl-head">
                {/* The home page is its own app, so a plain link. */}
                <a href="/">
                    <img
                        src="/images/logo/opticore-logo.webp"
                        alt="Opticore Solutions Ltd. home"
                        width={624}
                        height={168}
                    />
                </a>
            </header>

            <main className="osl-body">
                <div className="osl-home" inert={Boolean(active)}>
                    <h1 className="osl-sr">Our services</h1>

                    <div
                        ref={grid}
                        className="osl-grid"
                        data-services={services.length}
                        data-roomy={size.roomy || undefined}
                        data-arrow={size.arrow || undefined}
                        data-art={size.art || undefined}
                        style={
                            {
                                '--gap': `${gap}px`,
                                '--w': `${Math.floor(tileFit.width) - 1}px`,
                                '--h': `${Math.floor(tileFit.height) - 1}px`,
                                '--name': `${size.name}px`,
                                '--line': `${size.line}px`,
                                '--pad': `${size.pad}px`,
                                '--step': `${Math.min(90, 600 / count)}ms`,
                            } as CSSProperties
                        }
                    >
                        {services.map((service, index) => (
                            <button
                                key={service.slug}
                                type="button"
                                className="osl-tile"
                                data-theme={themeOf(service, index)}
                                data-tile={service.slug}
                                data-play={plays(index) || undefined}
                                style={{ '--i': index } as CSSProperties}
                                ref={(node) => {
                                    if (node) {
                                        tiles.current.set(service.slug, node);
                                    }
                                }}
                                onClick={() => open(service.slug)}
                            >
                                <span className="osl-tile-name">
                                    {service.name}
                                </span>
                                <span className="osl-tile-line">
                                    {service.line}
                                </span>
                                <span
                                    className="osl-tile-go"
                                    aria-hidden="true"
                                >
                                    <ArrowUpRight />
                                </span>
                                <Art service={service} />
                            </button>
                        ))}
                        <a
                            className="osl-tile"
                            data-theme="blue"
                            data-tile="count"
                            href="/old-web/contact"
                            style={{ '--i': services.length } as CSSProperties}
                        >
                            <span className="osl-tile-name">
                                Not sure what you need?
                            </span>
                            <span className="osl-tile-line">
                                Tell us about your project and we’ll help you
                                choose the right service.
                            </span>
                            <span className="osl-tile-ask">
                                Contact us <ArrowUpRight aria-hidden="true" />
                            </span>
                        </a>
                    </div>
                </div>

                {active && (
                    <section
                        ref={sheet}
                        className="osl-sheet"
                        data-theme={themeOf(active, activeIndex)}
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
                                <Art service={active} labels />
                            </div>
                            <ul
                                ref={list}
                                data-count={active.items.length}
                                data-lines={rows.height >= 58 || undefined}
                                style={
                                    {
                                        '--gap': `${rowGap}px`,
                                        '--w': `${Math.floor(rows.width) - 1}px`,
                                        '--h': `${Math.floor(rows.height) - 1}px`,
                                        '--name': `${clamp(Math.min(13, rows.height / 2.4), 26 * su, 60)}px`,
                                        '--line': `${clamp(12, 15.5 * su, 36)}px`,
                                        '--pad': `${clamp(2, 24 * su, 56)}px`,
                                        '--step': `${Math.min(70, 500 / (items || 1))}ms`,
                                    } as CSSProperties
                                }
                            >
                                {active.items.map((item, i) => (
                                    <li
                                        key={item.slug}
                                        style={{ '--i': i } as CSSProperties}
                                    >
                                        <h3>
                                            <Link
                                                href={`/start-services/${active.slug}/${item.slug}${window.location.search}`}
                                            >
                                                {item.name}
                                            </Link>
                                        </h3>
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
