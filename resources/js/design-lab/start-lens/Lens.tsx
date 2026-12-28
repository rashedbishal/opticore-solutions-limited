/**
 * The lens: a motif taken from the logo's eye (not the logo itself, which is
 * never redrawn). A gradient ring, a dial that turns with the choice, a mark
 * that points at whatever is under the pointer, and a pupil that follows it.
 */
export function Lens({ aim, turn }: { aim: number; turn: number }) {
    return (
        <svg viewBox="-100 -100 200 200" aria-hidden="true" focusable="false">
            <defs>
                <linearGradient id="osl-lens-ring" x1="0" y1="1" x2="1" y2="0">
                    <stop offset="0" stopColor="#35D0F5" />
                    <stop offset=".3" stopColor="#13A9E9" />
                    <stop offset=".55" stopColor="#2452D9" />
                    <stop offset=".8" stopColor="#7925E8" />
                    <stop offset="1" stopColor="#A52BFA" />
                </linearGradient>
                <radialGradient id="osl-lens-pupil" cx=".38" cy=".34" r=".75">
                    <stop offset="0" stopColor="#fff" />
                    <stop offset=".22" stopColor="#A52BFA" />
                    <stop offset="1" stopColor="#2452D9" />
                </radialGradient>
            </defs>

            <circle className="osl-halo" r="97" />
            <circle className="osl-ring" r="81" pathLength={1} />
            <g className="osl-dial" style={{ rotate: `${turn}deg` }}>
                <circle className="osl-ticks" r="62" pathLength={240} />
                <circle className="osl-inner" r="48" pathLength={1} />
            </g>
            <g className="osl-aim" style={{ rotate: `${aim}deg` }}>
                <circle r="97" pathLength={360} />
                <circle className="osl-aim-dot" cx="97" r="3" />
            </g>
            <g className="osl-pupil">
                <circle r="25" fill="url(#osl-lens-pupil)" />
            </g>
        </svg>
    );
}
