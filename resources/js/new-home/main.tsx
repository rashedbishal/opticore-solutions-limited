import type { HomeVideos, ServiceButton } from './NewHome';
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

    createRoot(root).render(<NewHome videos={videos} services={services} />);
}
