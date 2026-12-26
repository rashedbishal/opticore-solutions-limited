import { useEffect } from 'react';
import { startNewHome } from './engine.js';
import markup from './markup.html?raw';

/**
 * The new home page (the OSL demo, carried over unchanged). The page's markup is put in once and React never
 * touches it again: the demo's scripts add, move and remove elements inside it by themselves.
 */
export default function NewHome() {
    useEffect(() => startNewHome(), []);

    return (
        <div
            style={{ display: 'contents' }}
            dangerouslySetInnerHTML={{ __html: markup }}
        />
    );
}
