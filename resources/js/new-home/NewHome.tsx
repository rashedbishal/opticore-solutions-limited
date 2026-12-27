import { useEffect } from 'react';
import { startNewHome } from './engine.js';
import markup from './markup.html?raw';

/**
 * The new home page (the OSL demo, carried over unchanged). The page's markup is put in once and React never
 * touches it again: the demo's scripts add, move and remove elements inside it by themselves.
 */
/** The videos from the CMS (Website > Home videos): each list's addresses, titles and descriptions. */
export interface HomeVideo {
    url: string;
    title: string;
    description: string | null;
}

export interface HomeVideos {
    reels: HomeVideo[];
    swarm: HomeVideo[];
}

/** A category's button on the home page's arc: its name and its icon (SVG markup on Lucide's 24 x 24 grid). */
export interface ServiceButton {
    slug: string;
    label: string;
    icon: string;
    svg: string;
}

/** A brand's logo for the strip under "friends" (Admin > Brands): its name and the WebP address. */
export interface BrandLogo {
    name: string;
    logo: string;
}

export default function NewHome({
    videos,
    services,
    brands,
}: {
    videos: HomeVideos;
    services: ServiceButton[];
    brands: BrandLogo[];
}) {
    useEffect(
        () => startNewHome(videos, services, brands),
        [videos, services, brands],
    );

    return (
        <div
            style={{ display: 'contents' }}
            dangerouslySetInnerHTML={{ __html: markup }}
        />
    );
}
