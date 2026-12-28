/**
 * The five services and their sub-services, copied as they stand in the CMS
 * (categories.sub_services). The demo is static on purpose: no backend call.
 * Descriptions are shortened so each one stays on a line or two.
 */
import type { GlyphName } from './glyphs';

export interface SubService {
    name: string;
    line: string;
    glyph: GlyphName;
}

export interface Service {
    slug: string;
    name: string;
    line: string;
    /** Short name for the folder tabs. */
    short: string;
    /** The handwritten note under the object on the desk. */
    note: string;
    /** How far the object is turned on the desk, in degrees. */
    tilt: number;
    /** Brand colour for fills and drawings. */
    accent: string;
    /** Darker step of the accent, readable as small text on white. */
    ink: string;
    items: SubService[];
}

export const SERVICES: Service[] = [
    {
        slug: 'graphic-design',
        name: 'Graphic Design',
        line: 'Brand visuals that earn trust at first sight.',
        short: 'Design',
        note: 'make it look right',
        tilt: -4,
        accent: '#7925E8',
        ink: '#6A1BD1',
        items: [
            {
                name: 'Logo Design',
                line: 'Marks that work from avatar to billboard.',
                glyph: 'logo',
            },
            {
                name: 'Brand Identity',
                line: 'Type, colour and layout in one system.',
                glyph: 'identity',
            },
            {
                name: 'Packaging Design',
                line: 'Shelf-ready packs that show their value.',
                glyph: 'packaging',
            },
            {
                name: 'Social Media Graphics',
                line: 'Post systems that stay consistent.',
                glyph: 'social',
            },
            {
                name: 'Print Design',
                line: 'Brochures, flyers and signage.',
                glyph: 'print',
            },
            {
                name: 'Photoshop Editing',
                line: 'Retouching, compositing and cleanup.',
                glyph: 'retouch',
            },
        ],
    },
    {
        slug: 'digital-marketing',
        name: 'Digital Marketing',
        line: 'Campaigns that turn attention into customers.',
        short: 'Marketing',
        note: 'get it seen',
        tilt: 3,
        accent: '#13A9E9',
        ink: '#0A6F9E',
        items: [
            {
                name: 'SEO',
                line: 'Rank higher and be found for longer.',
                glyph: 'seo',
            },
            {
                name: 'Social Media Management',
                line: 'Planning and publishing, every channel.',
                glyph: 'community',
            },
            {
                name: 'Paid Ads',
                line: 'Search and social ads, tested and tuned.',
                glyph: 'ads',
            },
            {
                name: 'Content Marketing',
                line: 'Stories that build trust and leads.',
                glyph: 'content',
            },
            {
                name: 'Email Marketing',
                line: 'Sequences people actually open.',
                glyph: 'email',
            },
        ],
    },
    {
        slug: 'video-editing',
        name: 'Video Editing',
        line: 'Raw footage, cut into stories people finish.',
        short: 'Video',
        note: 'make them watch',
        tilt: -2,
        accent: '#A52BFA',
        ink: '#8714DB',
        items: [
            {
                name: 'Reels & Shorts',
                line: 'Hooks, captions and pace for social.',
                glyph: 'reels',
            },
            {
                name: 'YouTube Videos',
                line: 'Long-form edits that keep viewers.',
                glyph: 'youtube',
            },
            {
                name: 'Corporate Videos',
                line: 'Launches, updates and brand stories.',
                glyph: 'corporate',
            },
            {
                name: 'Motion Graphics',
                line: 'Titles, transitions and animation.',
                glyph: 'motion',
            },
            {
                name: 'Color Grading',
                line: 'A balanced, cinematic finish.',
                glyph: 'grading',
            },
        ],
    },
    {
        slug: '3d-production',
        name: '3D Production',
        line: 'Ideas with volume, light and realism.',
        short: '3D',
        note: 'make it feel real',
        tilt: 4,
        accent: '#2452D9',
        ink: '#2452D9',
        items: [
            {
                name: '3D Modeling',
                line: 'Clean models for products and spaces.',
                glyph: 'modeling',
            },
            {
                name: 'Arch Visualization',
                line: 'Spaces you can feel before they exist.',
                glyph: 'arch',
            },
            {
                name: 'Product Rendering',
                line: 'Sharp imagery for launches and ads.',
                glyph: 'render',
            },
            {
                name: 'Animation',
                line: 'Show how it moves and fits together.',
                glyph: 'animation',
            },
        ],
    },
    {
        slug: 'web-development',
        name: 'Web Development',
        line: 'Fast websites built to convert and grow.',
        short: 'Web',
        note: 'put it online',
        tilt: -3,
        accent: '#35D0F5',
        ink: '#08718A',
        items: [
            {
                name: 'Custom Web Apps',
                line: 'Tailored products on solid foundations.',
                glyph: 'app',
            },
            {
                name: 'E-Commerce',
                line: 'Stores made for trust and speed.',
                glyph: 'commerce',
            },
            {
                name: 'CMS',
                line: 'Edit your site without a developer.',
                glyph: 'cms',
            },
            {
                name: 'Landing Pages',
                line: 'One page, one offer, clear action.',
                glyph: 'landing',
            },
            {
                name: 'Maintenance',
                line: 'Updates and care after launch.',
                glyph: 'maintenance',
            },
        ],
    },
];
