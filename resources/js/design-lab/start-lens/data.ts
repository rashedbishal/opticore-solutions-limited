/**
 * The five services and their sub-services, copied as they stand in the CMS
 * (categories.sub_services). Static on purpose: no backend call. Descriptions
 * are shortened so each stays on a line or two. Colours are the brand's.
 */
export interface Service {
    slug: string;
    name: string;
    /** For tight places. */
    short: string;
    line: string;
    color: string;
    items: { name: string; line: string }[];
}

export const SERVICES: Service[] = [
    {
        slug: 'graphic-design',
        name: 'Graphic Design',
        line: 'Brand visuals that earn trust at first sight.',
        short: 'Design',
        color: '#7925E8',
        items: [
            {
                name: 'Logo Design',
                line: 'Marks that work from avatar to billboard.',
            },
            {
                name: 'Brand Identity',
                line: 'Type, colour and layout in one system.',
            },
            {
                name: 'Packaging Design',
                line: 'Shelf-ready packs that show their value.',
            },
            {
                name: 'Social Media Graphics',
                line: 'Post systems that stay consistent.',
            },
            {
                name: 'Print Design',
                line: 'Brochures, flyers and signage.',
            },
            {
                name: 'Photoshop Editing',
                line: 'Retouching, compositing and cleanup.',
            },
        ],
    },
    {
        slug: 'digital-marketing',
        name: 'Digital Marketing',
        line: 'Campaigns that turn attention into customers.',
        short: 'Marketing',
        color: '#13A9E9',
        items: [
            {
                name: 'SEO',
                line: 'Rank higher and be found for longer.',
            },
            {
                name: 'Social Media Management',
                line: 'Planning and publishing, every channel.',
            },
            {
                name: 'Paid Ads',
                line: 'Search and social ads, tested and tuned.',
            },
            {
                name: 'Content Marketing',
                line: 'Stories that build trust and leads.',
            },
            {
                name: 'Email Marketing',
                line: 'Sequences people actually open.',
            },
        ],
    },
    {
        slug: 'video-editing',
        name: 'Video Editing',
        line: 'Raw footage, cut into stories people finish.',
        short: 'Video',
        color: '#A52BFA',
        items: [
            {
                name: 'Reels & Shorts',
                line: 'Hooks, captions and pace for social.',
            },
            {
                name: 'YouTube Videos',
                line: 'Long-form edits that keep viewers.',
            },
            {
                name: 'Corporate Videos',
                line: 'Launches, updates and brand stories.',
            },
            {
                name: 'Motion Graphics',
                line: 'Titles, transitions and animation.',
            },
            {
                name: 'Color Grading',
                line: 'A balanced, cinematic finish.',
            },
        ],
    },
    {
        slug: '3d-production',
        name: '3D Production',
        line: 'Ideas with volume, light and realism.',
        short: '3D',
        color: '#2452D9',
        items: [
            {
                name: '3D Modeling',
                line: 'Clean models for products and spaces.',
            },
            {
                name: 'Arch Visualization',
                line: 'Spaces you can feel before they exist.',
            },
            {
                name: 'Product Rendering',
                line: 'Sharp imagery for launches and ads.',
            },
            {
                name: 'Animation',
                line: 'Show how it moves and fits together.',
            },
        ],
    },
    {
        slug: 'web-development',
        name: 'Web Development',
        line: 'Fast websites built to convert and grow.',
        short: 'Web',
        color: '#35D0F5',
        items: [
            {
                name: 'Custom Web Apps',
                line: 'Tailored products on solid foundations.',
            },
            {
                name: 'E-Commerce',
                line: 'Stores made for trust and speed.',
            },
            {
                name: 'CMS',
                line: 'Edit your site without a developer.',
            },
            {
                name: 'Landing Pages',
                line: 'One page, one offer, clear action.',
            },
            {
                name: 'Maintenance',
                line: 'Updates and care after launch.',
            },
        ],
    },
];
