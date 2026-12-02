import type { DesignLabDemo } from '@/design-lab/registry';
import type { ReactNode } from 'react';
import '@/design-lab/design-lab.css';

import { Head, Link } from '@inertiajs/react';
import { Suspense, useSyncExternalStore } from 'react';
import { DEMOS, findDemo } from '@/design-lab/registry';
import { designLab } from '@/routes';

interface Props {
    demo: string | null;
}

/**
 * Design Lab: a standalone sandbox for the next storefront design. It opts
 * out of the site layout (no header/footer/smooth scroll) and is not linked
 * from anywhere — reachable by URL only, and marked noindex.
 */
export default function DesignLabIndex({ demo }: Props) {
    const active = findDemo(demo);

    return (
        <div
            className="min-h-dvh bg-[#0b0b0c] text-zinc-100 antialiased"
            style={{
                fontFamily:
                    "system-ui, -apple-system, 'SF Pro Display', 'Segoe UI', Roboto, sans-serif",
            }}
        >
            <Head
                title={active ? `${active.title} · Design Lab` : 'Design Lab'}
            >
                <meta name="robots" content="noindex, nofollow" />
            </Head>

            {active ? (
                <DemoView demo={active} />
            ) : (
                <DemoIndex unknownSlug={demo} />
            )}
        </div>
    );
}

DesignLabIndex.layout = (page: ReactNode) => page;

function DemoIndex({ unknownSlug }: { unknownSlug: string | null }) {
    return (
        <main className="mx-auto max-w-5xl px-4 py-16 sm:px-8 sm:py-24">
            <p className="text-xs font-medium tracking-[0.2em] text-zinc-500 uppercase">
                Opticore · Internal
            </p>
            <h1 className="mt-3 text-4xl font-semibold tracking-tight sm:text-5xl">
                Design Lab
            </h1>
            <p className="mt-4 max-w-2xl text-zinc-400">
                Work-in-progress components and animations for the next
                storefront. Nothing here is wired into the live site yet.
            </p>

            {unknownSlug && (
                <p className="mt-8 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
                    No demo called “{unknownSlug}”. Pick one below.
                </p>
            )}

            <ul className="mt-12 grid gap-4 sm:grid-cols-2">
                {DEMOS.map((demo) => (
                    <li key={demo.slug}>
                        <Link
                            href={designLab(demo.slug).url}
                            className="group block h-full rounded-2xl border border-white/10 bg-white/[0.03] p-6 transition-colors hover:border-white/25 hover:bg-white/[0.06] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                        >
                            <h2 className="text-lg font-medium">
                                {demo.title}
                                <span
                                    aria-hidden="true"
                                    className="ml-2 inline-block text-zinc-500 transition-transform group-hover:translate-x-1"
                                >
                                    →
                                </span>
                            </h2>
                            <p className="mt-2 text-sm leading-relaxed text-zinc-400">
                                {demo.description}
                            </p>
                            <div className="mt-4 flex flex-wrap gap-2">
                                {demo.tags.map((tag) => (
                                    <span
                                        key={tag}
                                        className="rounded-full border border-white/10 px-2.5 py-0.5 text-xs text-zinc-400"
                                    >
                                        {tag}
                                    </span>
                                ))}
                            </div>
                        </Link>
                    </li>
                ))}
            </ul>
        </main>
    );
}

const noopSubscribe = () => () => {};

function DemoView({ demo }: { demo: DesignLabDemo }) {
    // Demos read `window` on first render (stage scaling etc.), so they only
    // mount in the browser — SSR and the first hydration pass render the
    // placeholder instead.
    const mounted = useSyncExternalStore(
        noopSubscribe,
        () => true,
        () => false,
    );

    const placeholder = (
        <div className="grid h-dvh place-items-center text-sm text-zinc-500">
            Loading {demo.title}…
        </div>
    );

    return (
        <div className="relative">
            {mounted ? (
                <Suspense fallback={placeholder}>
                    <demo.Component />
                </Suspense>
            ) : (
                placeholder
            )}

            <Link
                href={designLab().url}
                className="fixed top-4 left-4 z-50 rounded-full border border-white/20 bg-black/50 px-4 py-2 text-sm text-white backdrop-blur-md transition-colors hover:bg-black/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
                ← Design Lab
            </Link>
        </div>
    );
}
