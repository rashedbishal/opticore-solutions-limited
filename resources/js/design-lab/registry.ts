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
        slug: 'start-services',
        title: 'Start now: services',
        description:
            'The page after “Start now” → Company or Individual: a headline over a grid of illustrated tiles, one per service, each opening into its sub-services. Fits one screen.',
        tags: ['Brand colours', 'Bento grid', 'Animated'],
        Component: lazy(() => import('./start-services/StartServicesDemo')),
    },
    {
        slug: 'start-lens',
        title: 'Start now: the lens (paused)',
        description:
            'The page after “Start now” → Company or Individual: the five services orbit a lens taken from the logo, and choosing one opens a beam of light with its sub-services. Fits one screen.',
        tags: ['Brand colours', 'Animated', 'No scroll'],
        Component: lazy(() => import('./start-lens/StartServicesDemo')),
    },
    {
        slug: 'start-desk',
        title: 'Start now: studio desk (reference)',
        description:
            'The page after “Start now” → Company or Individual: a studio desk with a hand-drawn object for each of the five services, each unfolding into its sub-services. Fits one screen.',
        tags: ['Hand-drawn', 'Animated', 'No scroll'],
        Component: lazy(() => import('./start-desk/StartServicesDemo')),
    },
    {
        slug: 'home',
        title: 'Home',
        description:
            'The new demo homepage in the jelly glass theme: a logo made of project images that bursts into a fly-through galaxy as you scroll, and a Start button that grows into a name field and then a full-screen services story.',
        tags: ['Jelly glass', 'WebGL', 'Soft-body physics', 'Iteration 2'],
        Component: lazy(() => import('./glass-home/HomeDemo')),
    },
    {
        slug: 'glass-specimens',
        title: 'Glass specimens',
        description:
            'Glass shapes to try on their own: a capsule that splits and joins like liquid, and shapes that merge when dragged together.',
        tags: ['Jelly glass', 'WebGL', 'Motion stage 4'],
        Component: lazy(() => import('./glass-specimens/SpecimensDemo')),
    },
    {
        slug: 'liquid-glass',
        title: 'Liquid Glass control',
        description:
            'A glass sphere that morphs into a control pill, a menu and a scene viewer, with squash, stretch and elastic settles timed against the reference reel.',
        tags: ['GSAP', 'State machine', 'Keyboard accessible'],
        Component: lazy(() => import('./liquid-glass/LiquidGlassDemo')),
    },
    {
        slug: 'galaxy',
        title: 'Galaxy portfolio',
        description:
            'The imported spatial portfolio prototype: Opticore’s mark dissolves into a flight through image-based work, with project details in a glass panel.',
        tags: ['Three.js', 'Spatial portfolio', 'Imported prototype'],
        Component: lazy(() => import('./galaxy/App')),
    },
];

export function findDemo(slug: string | null): DesignLabDemo | undefined {
    return slug ? DEMOS.find((demo) => demo.slug === slug) : undefined;
}
