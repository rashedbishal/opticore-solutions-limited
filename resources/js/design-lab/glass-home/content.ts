/**
 * Content for the demo homepage. EVERYTHING HERE IS A PLACEHOLDER.
 *
 * - LOGO_SRC: the logo whose shape the image tiles form. Swap the file (or
 *   this path) for the new logo; the shape is sampled from it at load time,
 *   so nothing else needs to change. Any SVG/PNG with a transparent
 *   background works.
 * - PROJECTS / SERVICES: made-up entries until the real ones come from the
 *   CMS (Portfolio items and service Categories).
 */

export const LOGO_SRC = '/images/logo/logo.svg';

export type Motif =
    | 'circle'
    | 'rings'
    | 'square'
    | 'wave'
    | 'triangle'
    | 'grid';

export interface Project {
    /** 1-based display number. */
    number: number;
    title: string;
    category: string;
    year: string;
    description: string;
    /** Placeholder artwork: two hues (degrees) and a motif. */
    hues: [number, number];
    motif: Motif;
}

export type ServiceArt = 'orbit' | 'globe' | 'hourglass' | 'steps' | 'rings';

export interface Service {
    title: string;
    summary: string;
    art: ServiceArt;
}

export const SERVICES: Service[] = [
    {
        title: 'Video Editing',
        summary:
            'Placeholder. Story-first edits, colour and sound for brands, creators and campaigns.',
        art: 'orbit',
    },
    {
        title: 'Web Development',
        summary:
            'Placeholder. Fast, accessible websites and web apps, designed and built end to end.',
        art: 'globe',
    },
    {
        title: 'Brand Identity',
        summary:
            'Placeholder. Logos, type and colour systems that hold together everywhere they appear.',
        art: 'hourglass',
    },
    {
        title: 'Social Media',
        summary:
            'Placeholder. Content, scheduling and reporting that keep a brand present and growing.',
        art: 'steps',
    },
    {
        title: '3D & Motion',
        summary:
            'Placeholder. Product renders, animated explainers and motion systems.',
        art: 'rings',
    },
];

const MOTIFS: Motif[] = [
    'circle',
    'rings',
    'square',
    'wave',
    'triangle',
    'grid',
];

export const PROJECTS: Project[] = Array.from({ length: 108 }, (_, i) => {
    const number = i + 1;
    const hue = (i * 47 + 200) % 360;

    return {
        number,
        title: `Project ${String(number).padStart(2, '0')}`,
        category: SERVICES[i % SERVICES.length].title,
        year: String(2026 - (i % 4)),
        description:
            'Placeholder project. The real case study, images and results will come from the CMS: the brief, what we made, and what it changed for the client.',
        hues: [hue, (hue + 40 + (i % 3) * 30) % 360],
        motif: MOTIFS[i % MOTIFS.length],
    };
});
