import type {
    BrandLogo,
    ClientCase,
    HomeVideos,
    ServiceButton,
} from './NewHome';
import { createRoot } from 'react-dom/client';
import './home.css';
import NewHome from './NewHome';

const root = document.getElementById('new-home-root');

if (root) {
    let videos: HomeVideos = { reels: [], swarm: [] };

    try {
        videos = { ...videos, ...JSON.parse(root.dataset.videos ?? '{}') };
    } catch {
        // (unreadable: the page then plays its built-in clips)
    }

    let services: ServiceButton[] = [];

    try {
        const parsed = JSON.parse(root.dataset.services ?? '[]');
        services = Array.isArray(parsed) ? parsed : [];
    } catch {
        // (unreadable: the page then shows its built-in buttons)
    }

    let brands: BrandLogo[] = [];

    try {
        const parsed = JSON.parse(root.dataset.brands ?? '[]');
        brands = Array.isArray(parsed) ? parsed : [];
    } catch {
        // (unreadable: the logo area then stays empty)
    }

    let testimonials: ClientCase[] = [];

    try {
        const parsed = JSON.parse(root.dataset.testimonials ?? '[]');
        testimonials = Array.isArray(parsed) ? parsed : [];
    } catch {
        // (unreadable: the Clients Success section is then left out)
    }

    // the signed-in customer, for the round account button at the corner (null for a visitor)
    let user: { name: string } | null = null;

    try {
        const parsed = JSON.parse(root.dataset.user ?? 'null');
        user = parsed && typeof parsed.name === 'string' ? parsed : null;
    } catch {
        // (unreadable: no account button)
    }

    createRoot(root).render(
        <NewHome
            videos={videos}
            services={services}
            brands={brands}
            testimonials={testimonials}
            user={user}
        />,
    );
}
