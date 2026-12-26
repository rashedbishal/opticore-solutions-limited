import type { HomeVideos } from './NewHome';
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

    createRoot(root).render(<NewHome videos={videos} />);
}
