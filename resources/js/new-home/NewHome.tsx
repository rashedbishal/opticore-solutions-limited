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

export default function NewHome({ videos }: { videos: HomeVideos }) {
    useEffect(() => startNewHome(videos), [videos]);

    return (
        <div
            style={{ display: 'contents' }}
            dangerouslySetInnerHTML={{ __html: markup }}
        />
    );
}
