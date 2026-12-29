/**
 * The page a visitor reaches after "Start now" → Company / Individual: a
 * grid of tiles, one per service, filling the window. A tile grows into its
 * sub-services and shrinks back into its place. Same page for both kinds of
 * visitor; display only, nothing is sent anywhere.
 */
import type { Service } from './data';
import type { CSSProperties } from 'react';
import { usePage } from '@inertiajs/react';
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

/** Sub-services per row: never a gap, as the last row stretches. */
const subColumns = (n: number) => (n === 5 || n > 8 ? 3 : n > 2 ? 2 : 1);

export default function StartServicesDemo() {
    const { services = [] } = usePage<{ services?: Service[] }>().props;
    const [slug, setSlug] = useState(() => slugFromHash(services));
    const activeIndex = services.findIndex((service) => service.slug === slug);
    const active = services[activeIndex];
    const total = services.reduce((sum, s) => sum + s.items.length, 0);
    // The contact tile counts too: two rows up to eight tiles, then three.
    const count = services.length + 1;
    const columns = count <= 3 ? count : Math.ceil(count / (count > 8 ? 3 : 2));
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

    return (
        <div className="osl-bento">
            <header className="osl-head">
                <img
                    src="/images/logo/opticore-logo.webp"
                    alt="Opticore Solutions Ltd."
                    width={624}
                    height={168}
                />
            </header>

            <main className="osl-body">
                <div className="osl-home" inert={Boolean(active)}>
                    <h1 className="osl-sr">Our services</h1>

                    <div
                        className="osl-grid"
                        data-services={services.length}
                        style={
                            {
                                '--cols': columns,
                                '--cols-up': count <= 3 ? 1 : 2,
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
                            <span
                                className="osl-count"
                                style={{ '--total': total } as CSSProperties}
                                aria-hidden="true"
                            />
                            <span className="osl-sr">{total}</span>
                            <span className="osl-tile-line">
                                services across {services.length}{' '}
                                {services.length === 1
                                    ? 'discipline'
                                    : 'disciplines'}
                            </span>
                            <span className="osl-tile-name">
                                Not sure? Ask us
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
                                <Art service={active} />
                            </div>
                            <ul
                                data-count={active.items.length}
                                style={
                                    {
                                        '--cols': subColumns(
                                            active.items.length,
                                        ),
                                    } as CSSProperties
                                }
                            >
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
