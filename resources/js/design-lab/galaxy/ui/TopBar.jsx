import { useEffect, useState } from 'react';
import { siteCopy } from '../content/siteCopy';
import { boxActions, flightActions } from '../store/portfolioStore';

const formatTime = (timeZone) => {
    try {
        return new Intl.DateTimeFormat('en-GB', {
            hour: '2-digit',
            minute: '2-digit',
            timeZone,
        }).format(new Date());
    } catch {
        return '';
    }
};

function useClock(timeZone) {
    const [time, setTime] = useState(() => formatTime(timeZone));
    useEffect(() => {
        const id = setInterval(() => setTime(formatTime(timeZone)), 15000);
        return () => clearInterval(id);
    }, [timeZone]);
    return time;
}

// Top row: the mark, then labelled facts like a gallery card. "Selected", "About", "Contact" toggle their view in the
// glass box; the "Currently" and "Based in" lines open About too (people click them as if they were links).
// Phones (P10): the facts are hidden and a "Menu" word opens a panel with the navigation, the intro and the facts.
export default function TopBar() {
    const time = useClock(siteCopy.clockTimeZone);
    const [menu, setMenu] = useState(false);
    const home = (event) => {
        event.preventDefault();
        flightActions.home();
    };
    const about = (event) => {
        if (!event.target.closest('a')) boxActions.openSide('about');
    };
    const go = (action) => {
        setMenu(false);
        action();
    };

    useEffect(() => {
        const onKey = (e) => {
            if (e.key === 'Escape') setMenu(false);
        };
        addEventListener('keydown', onKey);
        return () => removeEventListener('keydown', onKey);
    }, []);

    return (
        <>
            <header className="topbar">
                <a
                    className="mark"
                    href="#"
                    onClick={home}
                    aria-label={`${siteCopy.brandName}, home`}
                >
                    <img
                        className="logo"
                        src="/design-lab/galaxy-assets/brand/icon.webp"
                        alt=""
                        width="48"
                        height="48"
                    />
                </a>
                <div className="col col-go" title="About" onClick={about}>
                    <span className="k">Currently:</span>
                    <span className="v">{siteCopy.currently}</span>
                </div>
                <div
                    className="col col-place col-go"
                    title="About"
                    onClick={about}
                >
                    <span className="k">Based in:</span>
                    <span className="v">
                        {siteCopy.basedIn} (
                        <time className="clock">{time}</time>)
                    </span>
                </div>
                <div className="col col-nav">
                    <span className="k">Navigation:</span>
                    <span className="v">
                        <button
                            type="button"
                            onClick={() => boxActions.openSide('selected')}
                        >
                            Selected
                        </button>
                        ,{' '}
                        <button type="button" onClick={flightActions.work}>
                            Work
                        </button>
                        ,{' '}
                        <button
                            type="button"
                            onClick={() => boxActions.openSide('about')}
                        >
                            About
                        </button>
                        ,{' '}
                        <button
                            type="button"
                            onClick={() => boxActions.openSide('contact')}
                        >
                            Contact
                        </button>
                    </span>
                </div>
                <button
                    type="button"
                    className="menu-btn"
                    aria-expanded={menu}
                    aria-controls="mnav"
                    onClick={() => setMenu(!menu)}
                >
                    <span>{menu ? 'Close' : 'Menu'}</span>
                    <i aria-hidden="true" />
                </button>
            </header>
            <div className={`mnav${menu ? 'open' : ''}`} id="mnav">
                <nav className="mnav-links">
                    <button
                        type="button"
                        onClick={() =>
                            go(() => boxActions.openSide('selected', false))
                        }
                    >
                        Selected work
                    </button>
                    <button
                        type="button"
                        onClick={() => go(flightActions.work)}
                    >
                        Work
                    </button>
                    <button
                        type="button"
                        onClick={() =>
                            go(() => boxActions.openSide('about', false))
                        }
                    >
                        About
                    </button>
                    <button
                        type="button"
                        onClick={() =>
                            go(() => boxActions.openSide('contact', false))
                        }
                    >
                        Contact
                    </button>
                </nav>
                <p className="mnav-lead">{siteCopy.lead}</p>
                <div className="mnav-facts">
                    <div>
                        <span className="k">Currently:</span>
                        <span className="v">{siteCopy.currently}</span>
                    </div>
                    <div>
                        <span className="k">Based in:</span>
                        <span className="v">
                            {siteCopy.basedIn} (
                            <time className="clock">{time}</time>)
                        </span>
                    </div>
                </div>
            </div>
        </>
    );
}
