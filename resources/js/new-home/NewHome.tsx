import { lazy, Suspense, useEffect } from 'react';
import { startNewHome } from './engine.js';
import markup from './markup.html?raw';

// Only a signed-in customer has the round account button, so its code (menu, icons, styles) is fetched only for them:
// a visitor's first load carries none of it.
const UserMenu = lazy(() =>
    import('../start-services/UserMenu').then((m) => ({
        default: m.UserMenu,
    })),
);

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

/** A Clients Success card (Admin > Testimonials): the company, the description, and the person's name and role. */
export interface ClientCase {
    company: string;
    description: string;
    name: string;
    role: string;
}

export default function NewHome({
    videos,
    services,
    brands,
    testimonials,
    user = null,
}: {
    videos: HomeVideos;
    services: ServiceButton[];
    brands: BrandLogo[];
    testimonials: ClientCase[];
    user?: { name: string; email?: string } | null;
}) {
    useEffect(
        () => startNewHome(videos, services, brands, testimonials),
        [videos, services, brands, testimonials],
    );

    return (
        <>
            {user && (
                <div className="oum-fixed">
                    <Suspense fallback={null}>
                        <UserMenu name={user.name} email={user.email} />
                    </Suspense>
                </div>
            )}
            <div
                style={{ display: 'contents' }}
                dangerouslySetInnerHTML={{ __html: markup }}
            />
        </>
    );
}
