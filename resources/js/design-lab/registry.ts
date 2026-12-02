import type { ComponentType, LazyExoticComponent } from 'react';
import { lazy } from 'react';

/**
 * Every demo shown in the Design Lab (/design-lab). Add an entry here to
 * make a new component or animation explorable — no route or backend
 * change is needed, `/design-lab/{slug}` resolves it client-side.
 */
export interface DesignLabDemo {
    slug: string;
    title: string;
    description: string;
    /** Short tags shown on the index card, e.g. the libraries it uses. */
    tags: string[];
    /** Lazy so a demo's code (and GSAP etc.) only loads when it's opened. */
    Component: LazyExoticComponent<ComponentType>;
}

export const DEMOS: DesignLabDemo[] = [
    {
        slug: 'home',
        title: 'Home — Start flow',
        description:
            'The new demo homepage: a liquid-glass Start Now button on a pointer-reactive studio backdrop that grows into a container asking for your name.',
        tags: ['Glass theme', 'WebGL', 'Soft-body physics', 'Iteration 1'],
        Component: lazy(() => import('./glass-home/HomeDemo')),
    },
    {
        slug: 'glass-theme',
        title: 'Glass theme',
        description:
            'Material and physics specimens for the glass theme in light and dark, with a live tuning panel for every token.',
        tags: ['Glass theme', 'Tuning panel', 'Iteration 1'],
        Component: lazy(() => import('./glass-theme/ThemeDemo')),
    },
    {
        slug: 'liquid-glass',
        title: 'Liquid Glass control',
        description:
            'A glass sphere that morphs into a control pill, a menu and a scene viewer, with squash, stretch and elastic settles timed against the reference reel.',
        tags: ['GSAP', 'State machine', 'Keyboard accessible'],
        Component: lazy(() => import('./liquid-glass/LiquidGlassDemo')),
    },
];

export function findDemo(slug: string | null): DesignLabDemo | undefined {
    return slug ? DEMOS.find((demo) => demo.slug === slug) : undefined;
}
