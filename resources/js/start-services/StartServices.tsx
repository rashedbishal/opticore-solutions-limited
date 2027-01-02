/**
 * The page a visitor reaches after "Start now" → Company / Individual: a
 * grid of tiles, one per service, filling the window, with the footer below. A
 * tile grows into its sub-services and shrinks back into its place. Same page for both kinds of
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
import { isWeakPhone } from '../new-home/lite.js';
import { Art } from './art';
import { themeOf } from './data';
import { fit, useBox } from './fit';
import { leaves, reportPath } from './frame';
import { PayFooter } from './PayFooter';
import { ServicesUserMenu } from './ServicesUserMenu';
import { useHeaderGlass } from './useHeaderGlass';
import { useSmoothScroll } from './useSmoothScroll';
import { useStillArt } from './useStillArt';
import './start-services.css';
import './detail.css';
import { WaveBackdrop } from './WaveBackdrop';

/** The open category, from the address: /services/video-motion. */
const slugFromPath = (services: Service[]) => {
    const slug = window.location.pathname.split('/')[2] ?? '';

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

/** How long one drawing has the turn to tell its story; then the next one (on a device that cannot play them all). */
const TURN = 11000;

/** More parts than this in one drawing, and a weak phone does not play it (see `heavy`). */
const HEAVY_PARTS = 45;

/**
 * Whether this device can animate all the drawings at once: any but a weak phone or computer (see lite.js). Measured on
 * real phones with all seven playing: a Galaxy A34 55 fps (57 with one), a Redmi Note 12 35 fps and an OPPO with a Helio
 * G35 7 fps, so those two take turns.
 */
function canPlayAll() {
    return typeof window !== 'undefined' && !isWeakPhone();
}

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

/**
 * Start Now uncovers this very page (loaded out of sight in a frame) and then opens it for real: both are drawn already
 * arrived, without the arrival animation, so it does not play twice.
 */
const arrivesAtOnce = () => {
    try {
        const flagged = window.sessionStorage.getItem('osl-instant') === '1';
        window.sessionStorage.removeItem('osl-instant');

        return flagged || window.self !== window.top;
    } catch {
        return window.self !== window.top;
    }
};

export default function StartServices() {
    useSmoothScroll();
    useHeaderGlass();
    useEffect(() => reportPath(), []);
    useLayoutEffect(() => {
        if (arrivesAtOnce()) {
            document.documentElement.classList.add('osl-instant');
        }
    }, []);

    const { services = [], active: openSlug = null } = usePage<{
        services?: Service[];
        active?: string | null;
    }>().props;
    // The list is /services; an open category adds its name: /services/video-motion.
    const base = '/services';
    const [slug, setSlug] = useState(() =>
        services.some((service) => service.slug === openSlug) ? openSlug : null,
    );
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
    const nameSize = clamp(Math.min(13, rows.height / 2.4), 26 * su, 60);
    const lineSize = clamp(12, 15.5 * su, 36);
    const pad = clamp(2, 24 * su, 56);
    // Thumbnails go over the words where the longest of them leave room, beside
    // them on a low, wide card, and nowhere on a card with room for neither.
    const inner = Math.max(1, rows.width - 2 * pad);
    const linesOf = (text: string, size: number) =>
        Math.min(3, Math.ceil((text.length * size * 0.49) / inner));
    const words = Math.max(
        0,
        ...(active?.items ?? []).map(
            (item) =>
                linesOf(item.name, nameSize) * nameSize * 1.15 +
                (linesOf(item.line, lineSize) * 1.35 + 0.25) * lineSize,
        ),
    );
    const spare =
        rows.height - words - Math.min(pad, rows.height / 8) - pad / 2 - 10;
    const thumb =
        spare >= 40
            ? 'top'
            : rows.height >= 58 && rows.width >= rows.height * 1.2 + 200
              ? 'side'
              : undefined;

    // Every card stacks its words from the bottom, so they line up only if each
    // name, and each line under it, takes the same height as the tallest one.
    // Measured from the real text, so any length or text size stays aligned.
    useLayoutEffect(() => {
        const node = list.current;

        if (!node) {
            return;
        }

        const level = () => {
            node.removeAttribute('data-tight');
            let need = 0;

            for (const [name, tag] of [
                ['--name-h', 'h3'],
                ['--line-h', 'p'],
            ]) {
                node.style.removeProperty(name);
                const tallest = Math.max(
                    0,
                    ...Array.from(
                        node.querySelectorAll<HTMLElement>(`li ${tag}`),
                        (text) => text.offsetHeight,
                    ),
                );
                node.style.setProperty(name, `${tallest}px`);
                need += tallest;
            }

            // no room for both: every card drops its line, so none is cut
            const card = node.querySelector('li');

            if (card) {
                const { paddingTop, paddingBottom } = getComputedStyle(card);
                node.toggleAttribute(
                    'data-tight',
                    need >
                        card.clientHeight -
                            parseFloat(paddingTop) -
                            parseFloat(paddingBottom),
                );
            }
        };

        level();
        // again once the brand font has replaced the fallback
        void document.fonts?.ready.then(level);
    }, [slug, rows.width, rows.height, nameSize, lineSize, thumb]);

    const [turn, setTurn] = useState(0);
    useEffect(() => {
        if (slug) {
            return;
        }

        const timer = window.setInterval(() => setTurn((t) => t + 1), TURN);

        return () => window.clearInterval(timer);
    }, [slug]);
    // Every drawing tells its story at once (the project lead's wish, 2027-01-02) on a device that can draw them all:
    // not a weak phone or computer, which take turns as before (one at a time, see the style sheet)
    const [everyone] = useState(() => canPlayAll());

    const sheet = useRef<HTMLElement>(null);
    const title = useRef<HTMLHeadingElement>(null);
    const tiles = useRef(new Map<string, HTMLButtonElement>());

    // A drawing with too many parts is too much for a weak phone even on its own (Video & Motion, 61 parts: 26 frames a
    // second on an OPPO with a Helio G35, against 48-60 for the rest, which had the whole page stuck at 17-21 fps for the
    // 12 seconds it played first). Those keep their finished picture there; the lighter ones take turns. The parts are
    // counted before the first paint, so the heavy one never starts.
    const [heavy, setHeavy] = useState<string[]>([]);
    useLayoutEffect(() => {
        if (everyone) {
            return;
        }

        setHeavy(
            services
                .filter(
                    (service) =>
                        (tiles.current
                            .get(service.slug)
                            ?.querySelector('.osl-art')
                            ?.querySelectorAll('*').length ?? 0) > HEAVY_PARTS,
                )
                .map((service) => service.slug),
        );
    }, [everyone, services]);
    const turns = services.filter((service) => !heavy.includes(service.slug));
    const plays = (index: number) =>
        everyone ||
        (turns.length > 0 &&
            services[index].slug === turns[turn % turns.length].slug);
    const previous = useRef<string | null>(null);
    const closing = useRef(false);
    const page = useRef<HTMLDivElement>(null);
    const holdArt = useStillArt(page, grid, Boolean(slug), turn);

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
            holdArt(shrink);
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

        const url = next ? `${base}/${next}` : base;
        // Keep Inertia's history state, so Back closes the service.
        window.history.pushState(window.history.state, '', url);
        reportPath();
        void show(next);
    };

    const onHistory = useEffectEvent(() => {
        reportPath();
        void show(slugFromPath(services));
    });

    useEffect(() => {
        // Back and Forward within this page are ours: left to Inertia they
        // would remount it instead of animating.
        // (this page is the list and any open category: /services and /services/video-motion)
        const isHere = () => {
            const path = window.location.pathname;

            return (
                path === base ||
                (path.startsWith(`${base}/`) && path.split('/').length === 3)
            );
        };
        const travel = (event: PopStateEvent) => {
            if (isHere()) {
                event.stopImmediatePropagation();
                onHistory();
            }
        };
        const escape = (event: KeyboardEvent) => {
            if (event.key === 'Escape' && window.location.pathname !== base) {
                window.history.pushState(window.history.state, '', base);
                onHistory();
            }
        };
        window.addEventListener('popstate', travel, { capture: true });
        window.addEventListener('keydown', escape);

        return () => {
            window.removeEventListener('popstate', travel, { capture: true });
            window.removeEventListener('keydown', escape);
        };
    }, [base]);

    useLayoutEffect(() => {
        const from = previous.current;
        previous.current = slug;

        if (from !== slug) {
            document.documentElement.scrollTop = 0;
        }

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
            holdArt(
                node.animate(
                    [{ clipPath: over(node, tile) }, { clipPath: FULL }],
                    TIMING,
                ),
            );
        }
    }, [slug, holdArt]);

    return (
        <div ref={page} className="osl-bento">
            <WaveBackdrop />
            <header className="osl-head">
                {/* The home page is its own app, so a plain link. */}
                <a href="/" target={leaves()}>
                    <img
                        src="/images/logo/opticore-logo.webp"
                        alt="Opticore Solutions Ltd. home"
                        width={624}
                        height={168}
                    />
                </a>
                <ServicesUserMenu />
            </header>

            <div className="osl-screen">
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
                                            tiles.current.set(
                                                service.slug,
                                                node,
                                            );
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
                                href="/contact"
                                target={leaves()}
                                style={
                                    { '--i': services.length } as CSSProperties
                                }
                            >
                                <span className="osl-tile-name">
                                    Not sure what you need?
                                </span>
                                <span className="osl-tile-line">
                                    Tell us about your project and we’ll help
                                    you choose the right service.
                                </span>
                                <span className="osl-tile-ask">
                                    Contact us{' '}
                                    <ArrowUpRight aria-hidden="true" />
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
                                    <div className="osl-title">
                                        <button
                                            type="button"
                                            className="osl-back"
                                            aria-label="All services"
                                            title="All services"
                                            onClick={() => open(null)}
                                        >
                                            <ArrowLeft aria-hidden="true" />
                                        </button>
                                        <h2
                                            id="osl-sheet-title"
                                            ref={title}
                                            tabIndex={-1}
                                        >
                                            {active.name}
                                        </h2>
                                    </div>
                                    <p>{active.line}</p>
                                    <Art service={active} labels />
                                </div>
                                <ul
                                    ref={list}
                                    data-count={active.items.length}
                                    data-lines={rows.height >= 58 || undefined}
                                    data-thumb={thumb}
                                    style={
                                        {
                                            '--gap': `${rowGap}px`,
                                            '--w': `${Math.floor(rows.width) - 1}px`,
                                            '--h': `${Math.floor(rows.height) - 1}px`,
                                            '--name': `${nameSize}px`,
                                            '--line': `${lineSize}px`,
                                            '--pad': `${pad}px`,
                                            '--step': `${Math.min(70, 500 / (items || 1))}ms`,
                                        } as CSSProperties
                                    }
                                >
                                    {active.items.map((item, i) => (
                                        <li
                                            key={item.slug}
                                            style={
                                                { '--i': i } as CSSProperties
                                            }
                                        >
                                            {thumb && item.image && (
                                                <img
                                                    src={item.image}
                                                    alt=""
                                                    decoding="async"
                                                    // a picture that is gone leaves a card without one
                                                    onError={(event) => {
                                                        event.currentTarget.hidden = true;
                                                    }}
                                                />
                                            )}
                                            <h3>
                                                {/* fetched while the pointer rests on it: the page is there by the time of the click */}
                                                <Link
                                                    href={`${base}/${active.slug}/${item.slug}`}
                                                    prefetch="hover"
                                                    cacheFor="1m"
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
            <div className="osd osl-foot">
                <PayFooter />
            </div>
        </div>
    );
}
