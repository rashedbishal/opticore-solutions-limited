import type { SharedPageProps } from '@/types';
import { Link, usePage } from '@inertiajs/react';
import { AnimatePresence, m as motion } from 'framer-motion';
import {
    PenTool,
    Globe,
    Film,
    Box,
    Code2,
    Mail,
    User,
    LogOut,
    LogIn,
    Home,
    Images,
    Briefcase,
    ListChecks,
    ArrowRight,
    Loader2,
} from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import ThemeSwitcher from '@/components/UI/ThemeSwitcher';
import {
    clientNavigationItem,
    isOrderAreaUrl,
    navigationItems,
} from '@/lib/site';
import { cn } from '@/lib/utils';

const IconMap: Record<string, any> = {
    PenTool,
    Globe,
    Film,
    Box,
    Code2,
    Mail,
    User,
    Home,
    Images,
    Briefcase,
    LogOut,
    LogIn,
    ListChecks,
};

interface MobileMenuProps {
    url: string;
    open: boolean;
    onClose: () => void;
}

const railEase = [0.16, 1, 0.3, 1] as const;

// The rail panel itself is masked (via an SVG <mask>, not an opaque div
// drawn on top of it) by a grid of squares that fade in/out in two
// alternating waves (even squares, then odd squares). A hidden square is
// therefore a genuine hole — it shows whatever is actually behind the rail
// (the blurred backdrop/page), not another layer's color. Opening grows the
// mask from nothing to fully revealed; closing is the exact reverse — no
// square ever fades in only to fade out again mid-open.
const TILE_COLS = 10;
// Rows are measured from the rail's actual rendered size (see the
// ResizeObserver below) so each square is a true square in pixels rather
// than an even fractional split of a tall, narrow rail. This is only the
// pre-measurement fallback.
const DEFAULT_TILE_ROWS = 17;
const TILE_DURATION = 0.8;
const WAVE_GAP = 0.42;
const POSITION_SPREAD = 0.75;
const TOTAL_WIPE_DURATION = WAVE_GAP + POSITION_SPREAD + TILE_DURATION + 0.1;

function tileDelay(row: number, col: number, tileRows: number) {
    const isEven = (row + col) % 2 === 0;
    const maxPositionSteps = TILE_COLS - 1 + (tileRows - 1);
    const positionDelay = (row + col) * (POSITION_SPREAD / maxPositionSteps);

    return (isEven ? 0 : WAVE_GAP) + positionDelay;
}

export default function MobileMenu({ url, open, onClose }: MobileMenuProps) {
    const { props } = usePage<SharedPageProps>();
    const { user } = props.auth;
    const [isLoggingOut, setIsLoggingOut] = useState(false);
    const maskId = useId();
    const railRef = useRef<HTMLDivElement>(null);
    const [tileRows, setTileRows] = useState(DEFAULT_TILE_ROWS);
    // The mask's <svg> is drawn in real pixel space (userSpaceOnUse) matching
    // this measured size, rather than fractional objectBoundingBox units —
    // see the comment on the <svg> below for why.
    const [railSize, setRailSize] = useState({ width: 0, height: 0 });
    // Once the wipe's first frame has measured the grid, later resizes are
    // ignored until the rail closes again — otherwise a mid-wipe viewport
    // change (e.g. the address bar collapsing as the menu opens on Samsung
    // Internet) changes tileRows while the <motion.rect> tiles are still
    // animating, remounting them with a different row count mid-transition.
    const wipeStartedRef = useRef(false);

    useEffect(() => {
        if (!open) {
            wipeStartedRef.current = false;

            return;
        }

        const el = railRef.current;

        if (!el) {
            return;
        }

        const updateTileRows = () => {
            if (wipeStartedRef.current) {
                return;
            }

            const { width, height } = el.getBoundingClientRect();

            if (width > 0 && height > 0) {
                setTileRows(
                    Math.max(1, Math.round(TILE_COLS * (height / width))),
                );
                setRailSize({ width, height });
            }
        };

        updateTileRows();
        wipeStartedRef.current = true;

        const observer = new ResizeObserver(updateTileRows);
        observer.observe(el);

        return () => observer.disconnect();
    }, [open]);

    const tiles = Array.from({ length: TILE_COLS * tileRows }, (_, i) => i);

    const navItems = user
        ? [...navigationItems, clientNavigationItem]
        : [...navigationItems];

    const authItems = user
        ? [
              {
                  label: 'Profile',
                  href: '/profile',
                  icon: 'User',
                  isPost: false,
                  isLogout: false,
              },
              {
                  label: 'Sign out',
                  href: '/logout',
                  icon: 'LogOut',
                  isPost: true,
                  isLogout: true,
              },
          ]
        : [
              {
                  label: 'Sign in',
                  href: '/login',
                  icon: 'LogIn',
                  isPost: false,
                  isLogout: false,
              },
          ];

    const allItems = [
        ...navItems.map((item) => ({
            ...item,
            isPost: false,
            isLogout: false,
        })),
        ...authItems,
    ];

    return (
        <AnimatePresence>
            {open && (
                <>
                    <motion.div
                        key="backdrop"
                        initial={{ opacity: 0, backdropFilter: 'blur(0px)' }}
                        animate={{ opacity: 1, backdropFilter: 'blur(4px)' }}
                        exit={{ opacity: 0, backdropFilter: 'blur(0px)' }}
                        transition={{ duration: 1.15, ease: railEase }}
                        className="fixed inset-0 z-60 bg-black/50 xl:hidden dark:bg-black/65"
                        onClick={onClose}
                    />

                    {/* Rail panel — stays put; the SVG mask referenced below
                        is what checkerboards its visibility in/out. */}
                    <motion.div
                        key="rail"
                        ref={railRef}
                        exit={{ opacity: 1 }}
                        transition={{ delay: TOTAL_WIPE_DURATION }}
                        style={{
                            WebkitMaskImage: `url(#${maskId})`,
                            maskImage: `url(#${maskId})`,
                            WebkitMaskRepeat: 'no-repeat',
                            maskRepeat: 'no-repeat',
                            WebkitMaskSize: '100% 100%',
                            maskSize: '100% 100%',
                        }}
                        className="fixed inset-y-0 right-0 z-60 flex w-[86%] max-w-sm flex-col overflow-hidden border-l border-slate-200/70 bg-gradient-to-b from-white to-slate-50/98 shadow-[-20px_0_60px_rgba(0,0,0,0.1),inset_0_0_0_1px_rgba(255,255,255,0.9)] xl:hidden dark:border-zinc-800 dark:from-[#1c1c22] dark:to-[#08080c] dark:shadow-[-24px_0_80px_rgba(0,0,0,0.85),inset_0_0_0_1px_rgba(255,255,255,0.04)]"
                    >
                        {/* Left-edge gradient glow stripe */}
                        <div
                            aria-hidden
                            className="pointer-events-none absolute inset-y-0 left-0 w-[3px]"
                            style={{
                                background:
                                    'linear-gradient(to bottom, transparent 0%, #7c3aed 22%, #22d3ee 72%, transparent 100%)',
                                boxShadow:
                                    '0 0 16px rgba(124,58,237,0.5), 0 0 36px rgba(34,211,238,0.18)',
                            }}
                        />

                        {/* Subtle ambient glow from the stripe */}
                        <div
                            aria-hidden
                            className="pointer-events-none absolute inset-y-0 left-0 w-28 bg-gradient-to-r from-violet-100/40 to-transparent dark:from-violet-950/30 dark:to-transparent"
                        />

                        {/* Rail header — closing happens via the navbar's
                            own hamburger/X toggle (the sole open/close
                            control, so its on-screen position never shifts
                            between the two states), so there's nothing to
                            render here besides the logo. */}
                        <div className="relative flex shrink-0 items-center pt-7 pr-5 pb-4 pl-7">
                            <Link
                                href="/old-web"
                                onClick={onClose}
                                className="inline-flex items-center"
                            >
                                <img
                                    src="/images/logo/opticore-logo.webp"
                                    alt="Opticore Solutions"
                                    decoding="async"
                                    className="block h-10 w-auto dark:hidden"
                                />
                                <img
                                    src="/images/logo/opticore-logo-dark.webp"
                                    alt="Opticore Solutions"
                                    decoding="async"
                                    className="hidden h-10 w-auto dark:block"
                                />
                            </Link>
                        </div>

                        {/* Unified item list — no independent fade here; the
                            mask above is the sole reveal mechanism, so a
                            square genuinely hides/exposes whatever content
                            sits underneath it. */}
                        <div className="hide-scrollbar relative flex-1 overflow-y-auto overscroll-contain pr-5 pb-2 pl-7">
                            <div>
                                {allItems.map((item) => {
                                    const Icon = item.icon
                                        ? IconMap[item.icon]
                                        : null;
                                    const active =
                                        !item.isLogout &&
                                        (url === item.href ||
                                            (item.href ===
                                                clientNavigationItem.href &&
                                                isOrderAreaUrl(url)));

                                    const rowBase =
                                        'group flex w-full items-center gap-3.5 border-b py-4 transition-all duration-200 border-slate-200/70 dark:border-white/[0.05]';

                                    if (item.isLogout) {
                                        return (
                                            <Link
                                                key="logout"
                                                href={item.href}
                                                method="post"
                                                as="button"
                                                onStart={() =>
                                                    setIsLoggingOut(true)
                                                }
                                                onFinish={() =>
                                                    setIsLoggingOut(false)
                                                }
                                                disabled={isLoggingOut}
                                                onClick={() => {
                                                    window.dispatchEvent(
                                                        new CustomEvent(
                                                            'logout:start',
                                                        ),
                                                    );
                                                    onClose();
                                                }}
                                                className={cn(
                                                    rowBase,
                                                    'text-left disabled:opacity-50',
                                                )}
                                            >
                                                {isLoggingOut ? (
                                                    <Loader2 className="h-5 w-5 shrink-0 animate-spin text-violet-500 dark:text-violet-400" />
                                                ) : (
                                                    Icon && (
                                                        <Icon className="h-5 w-5 shrink-0 text-violet-500 dark:text-violet-400" />
                                                    )
                                                )}
                                                <span className="flex-1 text-base font-semibold text-zinc-700 dark:text-zinc-400">
                                                    {isLoggingOut
                                                        ? 'Signing out…'
                                                        : item.label}
                                                </span>
                                                <ArrowRight className="h-4 w-4 shrink-0 text-slate-300 transition-transform duration-200 group-hover:translate-x-0.5 dark:text-zinc-700" />
                                            </Link>
                                        );
                                    }

                                    return (
                                        <Link
                                            key={item.href}
                                            href={item.href}
                                            onClick={onClose}
                                            className={cn(rowBase)}
                                        >
                                            {Icon && (
                                                <Icon
                                                    className={cn(
                                                        'h-5 w-5 shrink-0 transition-colors',
                                                        active
                                                            ? 'text-violet-500 dark:text-violet-400'
                                                            : 'text-zinc-400 dark:text-zinc-600',
                                                    )}
                                                />
                                            )}
                                            <span
                                                className={cn(
                                                    'flex-1 text-base font-semibold transition-colors',
                                                    active
                                                        ? 'bg-gradient-to-r from-violet-500 to-cyan-500 bg-clip-text text-transparent dark:from-violet-300 dark:to-cyan-300'
                                                        : 'text-zinc-700 dark:text-zinc-400',
                                                )}
                                            >
                                                {item.label}
                                            </span>
                                            <ArrowRight
                                                className={cn(
                                                    'h-4 w-4 shrink-0 transition-all duration-200 group-hover:translate-x-0.5',
                                                    active
                                                        ? 'text-cyan-400 dark:text-cyan-500'
                                                        : 'text-slate-300 dark:text-zinc-700',
                                                )}
                                            />
                                        </Link>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Footer — theme switcher */}
                        <div className="flex shrink-0 items-center justify-between border-t border-slate-200/70 px-7 pt-4 pb-8 dark:border-zinc-800">
                            <span className="text-xs font-medium text-slate-500 dark:text-zinc-500">
                                Appearance
                            </span>
                            <ThemeSwitcher className="h-9 w-9" />
                        </div>
                    </motion.div>

                    {/* SVG mask definition — each rect is one checker square.
                        White = that square of the rail is visible; the
                        default (unpainted) mask background is transparent,
                        so a square at opacity 0 shows through to whatever is
                        actually behind the rail (the blurred backdrop/page),
                        not another opaque layer.

                        The <svg>/<mask> are drawn in real pixel space
                        (userSpaceOnUse, via an explicit viewBox matching the
                        measured rail size) rather than fractional
                        objectBoundingBox units. Firefox resolves the CSS
                        mask-size percentage on the rail using this wrapper
                        <svg>'s own intrinsic aspect ratio; left at its
                        visually-hidden 0x0 size (or with
                        maskContentUnits="objectBoundingBox", which is
                        agnostic to the wrapper's size), Firefox falls back to
                        a square intrinsic ratio and stretches it unevenly
                        onto the rail's non-square box, rendering every tile
                        as a rectangle instead of a square — Chromium/WebKit
                        don't have this quirk. Giving the wrapper the same
                        pixel size as the rail makes the mask's natural size
                        equal its mask-size target in every browser, so there
                        is no aspect ratio left to guess. */}
                    <svg
                        aria-hidden
                        viewBox={`0 0 ${railSize.width} ${railSize.height}`}
                        className="pointer-events-none absolute h-0 w-0 overflow-hidden"
                    >
                        <defs>
                            <mask id={maskId}>
                                {tiles.map((i) => {
                                    const col = i % TILE_COLS;
                                    const row = Math.floor(i / TILE_COLS);
                                    const delay = tileDelay(row, col, tileRows);
                                    const w = railSize.width / TILE_COLS;
                                    const h = railSize.height / tileRows;
                                    // Slightly overlap neighboring squares so
                                    // sub-pixel/antialiasing rounding never
                                    // leaves a hairline seam once every
                                    // square has faded to fully opaque.
                                    const overlapX = w * 0.03;
                                    const overlapY = h * 0.03;

                                    return (
                                        <motion.rect
                                            key={i}
                                            shapeRendering="crispEdges"
                                            x={col * w - overlapX / 2}
                                            y={row * h - overlapY / 2}
                                            width={w + overlapX}
                                            height={h + overlapY}
                                            fill="white"
                                            initial={{ opacity: 0 }}
                                            animate={{ opacity: 1 }}
                                            exit={{ opacity: 0 }}
                                            transition={{
                                                delay,
                                                duration: TILE_DURATION,
                                                ease: railEase,
                                            }}
                                        />
                                    );
                                })}
                            </mask>
                        </defs>
                    </svg>
                </>
            )}
        </AnimatePresence>
    );
}
