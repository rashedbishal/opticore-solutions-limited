import type {
    ClientLogo,
    FaqItem,
    HighlightItem,
    NavItem,
    PortfolioCategory,
    StatItem,
} from '@/types';

/** Pages that belong to the client's ordering area. */
export const orderAreaPrefixes = [
    '/order-drafts',
    '/order-requests',
    '/quotations',
    '/invoices',
    '/projects',
    '/meetings',
];

export const isOrderAreaUrl = (url: string): boolean =>
    orderAreaPrefixes.some(
        (prefix) => url === prefix || url.startsWith(`${prefix}/`),
    );

/** Added to the menu only for signed-in clients. */
export const clientNavigationItem: NavItem = {
    label: 'My Orders',
    href: '/order-drafts',
    icon: 'ListChecks',
};

export const navigationItems: NavItem[] = [
    { label: 'Services', href: '/services', icon: 'Briefcase' },
];

export const homeStats: StatItem[] = [
    { label: 'Projects', value: 50, suffix: '+' },
    { label: 'Happy Clients', value: 30, suffix: '+' },
    { label: 'Satisfaction', value: 100, suffix: '%' },
];

export const clientLogos: ClientLogo[] = [
    { name: 'North Peak', icon: 'Mountain' },
    { name: 'Velocity', icon: 'Zap' },
    { name: 'Aurelia', icon: 'Sparkles' },
    { name: 'Nova', icon: 'Orbit' },
    { name: 'Arbor', icon: 'Trees' },
    { name: 'Luma', icon: 'Sun' },
    { name: 'Kinetic', icon: 'Activity' },
    { name: 'Summit', icon: 'Pyramid' },
];

export const aboutBentoImages = [
    {
        src: '/images/about/about-creative.svg',
        alt: 'Opticore creative team workshop',
    },
    {
        src: '/images/about/about-marketing.svg',
        alt: 'Opticore campaign strategy dashboard',
    },
    {
        src: '/images/about/about-3d.svg',
        alt: 'Opticore motion and 3D production scene',
    },
    {
        src: '/images/about/about-web.svg',
        alt: 'Opticore web interface design system',
    },
];

export const portfolioCategories: PortfolioCategory[] = [
    {
        type: 'logo-identity',
        title: 'Logo & Identity',
        description:
            'Marks, systems, and identity applications that make brands feel established from the first glance.',
        items: [
            {
                title: 'Lumina Monogram',
                category: 'Identity',
                image: '/images/portfolio/identity.svg',
                alt: 'Lumina identity showcase',
                description:
                    'A minimalist monogram system designed for premium wellness positioning.',
            },
            {
                title: 'Summit Wordmark',
                category: 'Branding',
                image: '/images/portfolio/identity.svg',
                alt: 'Summit logo concept',
                description:
                    'A high-contrast wordmark crafted for bold digital and print applications.',
            },
            {
                title: 'North Peak System',
                category: 'Brand Suite',
                image: '/images/portfolio/identity.svg',
                alt: 'North Peak identity system',
                description:
                    'A geometric identity suite with typography and application guidance.',
            },
        ],
    },
    {
        type: 'packaging-design',
        title: 'Packaging Design',
        description:
            'Retail-ready packaging concepts built to communicate quality, clarity, and differentiation.',
        items: [
            {
                title: 'Arbor Living Line',
                category: 'Packaging',
                image: '/images/portfolio/packaging.svg',
                alt: 'Arbor packaging concept',
                description:
                    'A nature-led premium packaging system with tactile contrast and clarity.',
            },
            {
                title: 'Velora Serum',
                category: 'Beauty',
                image: '/images/portfolio/packaging.svg',
                alt: 'Velora serum packaging',
                description:
                    'Dark luxury packaging for a high-margin skincare launch.',
            },
            {
                title: 'Pulse Coffee',
                category: 'Consumer Goods',
                image: '/images/portfolio/packaging.svg',
                alt: 'Pulse coffee packaging',
                description:
                    'Graphic-led pouch design that balanced energy and shelf presence.',
            },
        ],
    },
    {
        type: 'social-media-graphics',
        title: 'Social Media Graphics',
        description:
            'High-performance visual systems for campaigns, product drops, and ongoing content calendars.',
        items: [
            {
                title: 'Flux Launch Set',
                category: 'Campaign',
                image: '/images/portfolio/social.svg',
                alt: 'Flux campaign graphics',
                description:
                    'A fast-moving launch pack designed for urgency and consistency across formats.',
            },
            {
                title: 'Nova Teaser Series',
                category: 'Product Social',
                image: '/images/portfolio/social.svg',
                alt: 'Nova teaser series',
                description:
                    'Teaser visuals built around dramatic product framing and strong contrast.',
            },
            {
                title: 'Aurelia Event Loop',
                category: 'Event Promotion',
                image: '/images/portfolio/social.svg',
                alt: 'Aurelia social event graphics',
                description:
                    'A modular visual system for event promotion and recap posts.',
            },
        ],
    },
    {
        type: 'print-design',
        title: 'Print Design',
        description:
            'Collateral and large-format graphics with strong hierarchy, finish detail, and brand consistency.',
        items: [
            {
                title: 'Investor Prospectus',
                category: 'Editorial',
                image: '/images/portfolio/print.svg',
                alt: 'Investor prospectus print layout',
                description:
                    'A sleek editorial system designed to carry complex information with confidence.',
            },
            {
                title: 'Conference Suite',
                category: 'Event Print',
                image: '/images/portfolio/print.svg',
                alt: 'Conference print suite',
                description:
                    'Signage and collateral designed for clarity at scale and in motion.',
            },
            {
                title: 'Brand Brochure',
                category: 'Sales Material',
                image: '/images/portfolio/print.svg',
                alt: 'Brand brochure concept',
                description:
                    'A premium brochure layout with layered image treatment and persuasive structure.',
            },
        ],
    },
    {
        type: 'photoshop-editing',
        title: 'Photoshop Editing',
        description:
            'Retouching and compositing work that turns rough source material into polished visual assets.',
        items: [
            {
                title: 'Studio Composite',
                category: 'Compositing',
                image: '/images/portfolio/photo.svg',
                alt: 'Photoshop compositing showcase',
                description:
                    'A layered product scene built for campaign-ready hero usage.',
            },
            {
                title: 'Beauty Retouch',
                category: 'Retouching',
                image: '/images/portfolio/photo.svg',
                alt: 'Beauty retouching example',
                description:
                    'Commercial retouching focused on refinement without losing realism.',
            },
            {
                title: 'Lifestyle Cleanup',
                category: 'Post Production',
                image: '/images/portfolio/photo.svg',
                alt: 'Lifestyle cleanup example',
                description:
                    'Tone, color, and environmental cleanup for polished final campaign imagery.',
            },
        ],
    },
];

export const faqItems: FaqItem[] = [
    {
        question: 'What services does Opticore Solutions Limited offer?',
        answer: 'We provide Graphic Design, Video Editing, Digital Marketing, 3D Production, and Web Development services, often combining them into one cohesive delivery pipeline.',
    },
    {
        question: 'How do I get started with a project?',
        answer: 'You can reach out through our contact form. We will review your goals, timeline, and scope, then recommend the most effective starting point.',
    },
    {
        question: 'What is your typical project turnaround time?',
        answer: 'Turnaround depends on scope, but focused design or editing projects often move within days, while larger branding, marketing, or web builds are structured around phased milestones.',
    },
    {
        question: 'Do you offer custom pricing packages?',
        answer: 'Yes. We build pricing around deliverables, complexity, and business goals instead of forcing clients into rigid one-size-fits-all packages.',
    },
    {
        question: 'How many revisions are included?',
        answer: 'Revision cycles are defined up front based on the project. We aim for efficient, high-signal feedback rounds rather than open-ended iteration that slows momentum.',
    },
    {
        question: 'Can I request a specific designer or editor?',
        answer: 'Yes, when availability allows. We can align you with a specialist whose style and strengths best fit the work.',
    },
    {
        question: 'What file formats do you deliver?',
        answer: 'Deliverables vary by service and can include source files, print-ready exports, social assets, development handoff files, optimized web formats, and presentation-ready renders.',
    },
    {
        question: 'Do you work with international clients?',
        answer: 'Yes. Opticore works remotely with clients across markets and time zones, with communication workflows built to keep projects moving clearly.',
    },
    {
        question: 'How do I track my project progress?',
        answer: 'We use structured checkpoints, milestone reviews, and clear update loops so you always know what is in progress, what is pending, and what comes next.',
    },
    {
        question: 'What payment methods do you accept?',
        answer: 'We support standard digital payment methods and confirm the most suitable payment arrangement during onboarding.',
    },
    {
        question: 'Do you sign NDAs for confidential projects?',
        answer: 'Yes. We regularly work with confidential launches and can sign NDAs when discretion is required.',
    },
    {
        question: 'How do I apply for a job at Opticore?',
        answer: 'Visit the Career page, open the role that fits your experience, and submit the application form with your details, portfolio link, and a concise introduction.',
    },
];

export const culturePerks: HighlightItem[] = [
    {
        title: 'Remote-Friendly',
        description:
            'We build distributed workflows that protect momentum, focus, and strong communication across time zones.',
    },
    {
        title: 'Creative Environment',
        description:
            'Design craft, experimentation, and taste matter here. We care deeply about the quality of what reaches the client.',
    },
    {
        title: 'Growth-Focused',
        description:
            'You will work on ambitious projects, sharpen your process, and expand your range alongside a multidisciplinary team.',
    },
];
