import { useEffect } from 'react';
import CosmosCanvas from './ui/CosmosCanvas';
import TopBar from './ui/TopBar';
import Hero from './ui/Hero';
import FlyBar from './ui/FlyBar';
import GlassBox from './ui/GlassBox';
import { Social } from './ui/SideViews';
import { boxActions, usePortfolioStore } from './store/portfolioStore';
import './App.css';

// The 3D engine (P2+) under the DOM overlay (P4+). Flight state is mirrored as body classes, as on the reference:
// body.away (the hero steps away), body.far (the fly bar and the top/bottom fades show), body.boxed (a box is open)
// and body.side (About or Contact is open: the social links show).
export default function App() {
    const away = usePortfolioStore((s) => s.away);
    const far = usePortfolioStore((s) => s.far);
    const boxed = usePortfolioStore((s) => !!s.box);
    const side = usePortfolioStore(
        (s) => s.box?.view === 'about' || s.box?.view === 'contact',
    );

    useEffect(() => {
        document.documentElement.classList.add('galaxy-page');
        document.body.classList.add('galaxy-page');

        return () => {
            document.documentElement.classList.remove('galaxy-page');
            document.body.classList.remove('galaxy-page');
        };
    }, []);

    useEffect(() => {
        const onKey = (e) => {
            if (e.key === 'Escape') boxActions.close();
        };
        addEventListener('keydown', onKey);
        return () => removeEventListener('keydown', onKey);
    }, []);

    return (
        <main
            className={[
                'portfolio',
                'galaxy-demo',
                away && 'away',
                far && 'far',
                boxed && 'boxed',
                side && 'side',
            ]
                .filter(Boolean)
                .join(' ')}
        >
            <CosmosCanvas />
            <TopBar />
            <Hero />
            <FlyBar />
            <GlassBox />
            <Social />
        </main>
    );
}
