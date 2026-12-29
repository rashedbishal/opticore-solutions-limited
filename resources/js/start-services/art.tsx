/**
 * The scenes a service can be given in the CMS, in SVG; motion in scenes.css. Each tells
 * what the service does: a logo being designed, a film being cut, a model being
 * built, a page being worked on, a campaign taking off. "pop" parts arrive
 * when the page opens ("--d" is their turn), then the scene loops. Every loop
 * starts and ends on the finished picture, which is also what reduced motion
 * shows. No numbers or claims are drawn: these are pictures, not data.
 */
import type { Service } from './data';
import type { CSSProperties, ReactNode } from 'react';
import { AutoScene } from './auto';
import { MORE } from './more';
import './scenes.css';

const d = (turn: number) => ({ '--d': turn }) as CSSProperties;

const CURSOR = 'M0 0l26 30-13 1-6 13z';

/** An isometric block whose top corner is at x, y. */
function Block({
    x,
    y,
    className,
}: {
    x: number;
    y: number;
    className: string;
}) {
    return (
        <g className={className}>
            <path d={`M${x} ${y}l32 16-32 16-32-16z`} fill="#9BB2F2" />
            <path d={`M${x - 32} ${y + 16}l32 16v32l-32-16z`} fill="#2452D9" />
            <path d={`M${x + 32} ${y + 16}l-32 16v32l32-16z`} fill="#17379A" />
            <path
                className="b3-wire"
                d={`M${x} ${y}l32 16v32l-32 16-32-16V${y + 16}zM${x - 32} ${y + 16}l32 16 32-16M${x} ${y + 32}v32`}
                pathLength={1}
                fill="none"
                style={{ stroke: 'var(--ink)' }}
                strokeWidth="1.5"
                strokeLinejoin="round"
            />
        </g>
    );
}

const POINTS = [
    [36, 112],
    [74, 90],
    [112, 98],
    [150, 62],
    [188, 68],
    [226, 32],
    [264, 10],
];

const ART: Record<string, ReactNode> = {
    design: (
        <>
            <g className="pop" style={d(0)}>
                <rect
                    x="70"
                    y="12"
                    width="200"
                    height="156"
                    rx="14"
                    fill="#fff"
                />
            </g>
            {/* The mark: three shapes dragged into place, then recoloured. */}
            <g className="lift">
                <g className="gd-mark">
                    <g className="gd-ring">
                        <circle
                            className="gd-hue"
                            cx="170"
                            cy="72"
                            r="36"
                            fill="none"
                            stroke="#7925E8"
                            strokeWidth="16"
                        />
                    </g>
                    <path className="gd-play" d="M160 54l30 18-30 18z" />
                    <g className="gd-dot">
                        <circle cx="208" cy="36" r="10" fill="#35D0F5" />
                    </g>
                </g>
            </g>
            <rect
                className="gd-name"
                x="124"
                y="128"
                width="92"
                height="10"
                rx="5"
                fill="#080B3A"
            />
            <rect
                className="gd-tag"
                x="142"
                y="146"
                width="56"
                height="6"
                rx="3"
                fill="#C9B8EE"
            />
            <g
                className="gd-select"
                fill="#fff"
                stroke="#080B3A"
                strokeWidth="1.5"
            >
                <rect
                    x="120"
                    y="22"
                    width="100"
                    height="100"
                    fill="none"
                    strokeDasharray="5 4"
                />
                {[
                    [116, 18],
                    [216, 18],
                    [116, 118],
                    [216, 118],
                ].map(([x, y]) => (
                    <rect key={`${x}-${y}`} x={x} y={y} width="8" height="8" />
                ))}
            </g>
            <g className="pop" style={d(2)}>
                <circle cx="36" cy="44" r="18" fill="#7925E8" />
                <circle cx="36" cy="90" r="18" fill="#2452D9" />
                <circle cx="36" cy="136" r="18" fill="#13A9E9" />
                <circle
                    className="gd-pick"
                    cx="36"
                    cy="44"
                    r="24"
                    fill="none"
                    style={{ stroke: 'var(--ink)' }}
                    strokeWidth="2.5"
                />
            </g>
            <g className="gd-cursor">
                <path d={CURSOR} fill="#080B3A" stroke="#fff" strokeWidth="2" />
            </g>
        </>
    ),
    video: (
        <>
            {/* The preview: each shot lasts as long as its clip below. */}
            <g className="pop" style={d(1)}>
                <rect
                    x="55"
                    y="4"
                    width="190"
                    height="110"
                    rx="12"
                    fill="#080B3A"
                />
                <g className="ve-shot ve-shot-1">
                    <circle
                        className="ve-sun"
                        cx="196"
                        cy="38"
                        r="14"
                        fill="#35D0F5"
                    />
                    <path d="M55 104l52-52 34 34 26-24 78 52H67z" fill="#fff" />
                </g>
                <g className="ve-shot ve-shot-2">
                    <g className="ve-zoom">
                        <circle cx="150" cy="48" r="20" fill="#fff" />
                        <path d="M108 114c4-54 80-54 84 0z" fill="#A52BFA" />
                    </g>
                </g>
                <g className="ve-shot ve-shot-3">
                    <circle cx="150" cy="50" r="28" fill="#fff" />
                    <path d="M141 36l24 14-24 14z" fill="#7925E8" />
                    <rect
                        className="ve-caption"
                        x="92"
                        y="88"
                        width="116"
                        height="10"
                        rx="5"
                        fill="#35D0F5"
                    />
                </g>
            </g>
            <g className="pop" style={d(2)}>
                <rect
                    x="20"
                    y="124"
                    width="260"
                    height="54"
                    rx="10"
                    style={{ fill: 'var(--ink)' }}
                    fillOpacity=".12"
                />
                <rect
                    x="28"
                    y="130"
                    width="78"
                    height="20"
                    rx="4"
                    fill="#35D0F5"
                />
                {/* the middle clip is cut in two and closed up again */}
                <rect
                    className="ve-cut-a"
                    x="110"
                    y="130"
                    width="40"
                    height="20"
                    rx="4"
                    style={{ fill: 'var(--ink)' }}
                />
                <rect
                    className="ve-cut-b"
                    x="150"
                    y="130"
                    width="40"
                    height="20"
                    rx="4"
                    style={{ fill: 'var(--ink)' }}
                />
                <rect
                    x="194"
                    y="130"
                    width="78"
                    height="20"
                    rx="4"
                    fill="#A52BFA"
                />
                {Array.from({ length: 40 }, (_, i) => (
                    <rect
                        key={i}
                        className="ve-wave"
                        x={29 + i * 6.1}
                        y="155"
                        width="3"
                        height="18"
                        rx="1.5"
                        style={{ ...d(i % 7), fill: 'var(--ink)' }}
                        opacity=".55"
                    />
                ))}
            </g>
            <g className="ve-head">
                <path
                    d="M20 118h16l-8 10zM27 126h2v52h-2z"
                    style={{ fill: 'var(--ink)' }}
                />
            </g>
        </>
    ),
    '3d': (
        <>
            <g
                className="pop"
                style={{ ...d(0), stroke: 'var(--ink)' }}
                strokeOpacity=".12"
                fill="none"
            >
                <path d="M150 96l128 64M150 96L22 160M118 112l128 64M182 112L54 176M86 128l96 48M214 128l-96 48M54 144l64 32M246 144l-64 32" />
            </g>
            <ellipse
                className="b3-shadow"
                cx="150"
                cy="152"
                rx="72"
                ry="14"
                fill="#080B3A"
                opacity=".08"
            />
            {/* Built block by block: drawn as a wireframe, then made solid. */}
            <g className="pop" style={d(1)}>
                <Block x={134} y={80} className="b3 b3-1" />
                <Block x={102} y={96} className="b3 b3-2" />
                <Block x={134} y={48} className="b3 b3-3" />
                <Block x={166} y={96} className="b3 b3-4" />
            </g>
            <g className="lift">
                <g className="b3-ball">
                    <circle cx="236" cy="56" r="20" fill="#35D0F5" />
                    <circle cx="229" cy="49" r="6" fill="#fff" opacity=".6" />
                </g>
            </g>
            <g className="b3-cone">
                <path d="M52 62l24 46H28z" fill="#A52BFA" />
                <ellipse cx="52" cy="108" rx="24" ry="6" fill="#7925E8" />
            </g>
        </>
    ),
    web: (
        <>
            <g className="pop" style={d(1)}>
                <rect
                    x="30"
                    y="10"
                    width="240"
                    height="160"
                    rx="14"
                    style={{ fill: 'var(--ink)' }}
                    fillOpacity=".1"
                />
                <circle cx="48" cy="27" r="4" fill="#35D0F5" />
                <circle cx="62" cy="27" r="4" fill="#A52BFA" />
                <circle cx="76" cy="27" r="4" style={{ fill: 'var(--ink)' }} />
                <rect
                    x="94"
                    y="22"
                    width="160"
                    height="10"
                    rx="5"
                    style={{ fill: 'var(--ink)' }}
                    opacity=".12"
                />
                <rect
                    className="wd-load"
                    x="94"
                    y="22"
                    width="160"
                    height="10"
                    rx="5"
                    fill="#35D0F5"
                />
            </g>
            {/* The page's banner, which a click turns into another layout. */}
            <g className="pop" style={d(2)}>
                <rect
                    x="46"
                    y="44"
                    width="208"
                    height="54"
                    rx="8"
                    fill="#2452D9"
                />
                <g className="wd-a">
                    <rect
                        x="60"
                        y="56"
                        width="96"
                        height="8"
                        rx="4"
                        fill="#fff"
                    />
                    <rect
                        x="60"
                        y="70"
                        width="60"
                        height="6"
                        rx="3"
                        fill="#fff"
                        opacity=".5"
                    />
                    <rect
                        x="212"
                        y="72"
                        width="32"
                        height="16"
                        rx="8"
                        fill="#fff"
                    />
                </g>
                <g className="wd-b">
                    <circle cx="80" cy="71" r="18" fill="#35D0F5" />
                    <rect
                        x="112"
                        y="56"
                        width="120"
                        height="8"
                        rx="4"
                        fill="#fff"
                    />
                    <rect
                        x="112"
                        y="70"
                        width="86"
                        height="6"
                        rx="3"
                        fill="#fff"
                        opacity=".5"
                    />
                    <rect
                        x="212"
                        y="72"
                        width="32"
                        height="16"
                        rx="8"
                        fill="#A52BFA"
                    />
                </g>
            </g>
            <g className="lift">
                <g className="pop" style={d(3)}>
                    <g className="wd-card-1">
                        <rect
                            x="46"
                            y="108"
                            width="62"
                            height="50"
                            rx="8"
                            fill="#35D0F5"
                        />
                        <circle cx="62" cy="124" r="7" fill="#fff" />
                        <rect
                            x="56"
                            y="141"
                            width="40"
                            height="6"
                            rx="3"
                            fill="#fff"
                        />
                    </g>
                </g>
                <g className="pop" style={d(4)}>
                    <g className="wd-card-2">
                        <rect
                            x="119"
                            y="108"
                            width="62"
                            height="50"
                            rx="8"
                            fill="#7925E8"
                        />
                        <rect
                            x="128"
                            y="117"
                            width="44"
                            height="22"
                            rx="4"
                            fill="#fff"
                            opacity=".35"
                        />
                        <rect
                            x="128"
                            y="145"
                            width="30"
                            height="5"
                            rx="2.5"
                            fill="#fff"
                        />
                    </g>
                </g>
                <g className="pop" style={d(5)}>
                    <g className="wd-card-3">
                        <rect
                            x="192"
                            y="108"
                            width="62"
                            height="50"
                            rx="8"
                            fill="#A52BFA"
                        />
                        {[119, 131, 143].map((y) => (
                            <rect
                                key={y}
                                x="202"
                                y={y}
                                width="42"
                                height="5"
                                rx="2.5"
                                fill="#fff"
                            />
                        ))}
                    </g>
                </g>
            </g>
            <g className="wd-cursor">
                <circle
                    className="wd-click"
                    r="14"
                    fill="none"
                    stroke="#fff"
                    strokeWidth="3"
                />
                <path d={CURSOR} fill="#fff" stroke="#080B3A" strokeWidth="2" />
            </g>
        </>
    ),
    marketing: (
        <>
            {[38, 62, 52, 86, 78, 112, 136].map((height, i) => (
                <g key={height} className="grow" style={d(i)}>
                    <rect
                        className="dm-bar"
                        x={24 + i * 38}
                        y={166 - height}
                        width="24"
                        height={height}
                        rx="7"
                        style={{
                            ...d(i),
                            fill: i === 6 ? 'var(--accent)' : '#C5E9F9',
                        }}
                    />
                </g>
            ))}
            <path
                className="dm-line"
                d={`M${POINTS.join('L')}`}
                pathLength={1}
                fill="none"
                style={{ stroke: 'var(--ink)' }}
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeLinejoin="round"
            />
            <circle
                className="dm-ping"
                cx="264"
                cy="10"
                r="10"
                fill="none"
                stroke="#13A9E9"
                strokeWidth="3"
            />
            <g className="dm-lead">
                <circle cx="264" cy="10" r="9" fill="#13A9E9" />
            </g>
            {/* reactions coming in as the campaign runs */}
            <g className="dm-react dm-react-1">
                <circle cx="52" cy="54" r="18" fill="#fff" />
                <path
                    d="M52 63c-16-10-10-24 0-15 10-9 16 5 0 15z"
                    fill="#A52BFA"
                />
            </g>
            <g className="dm-react dm-react-2">
                <circle cx="108" cy="32" r="18" fill="#fff" />
                <path d="M98 24h20v13h-10l-7 6v-6h-3z" fill="#2452D9" />
            </g>
            <g className="dm-react dm-react-3">
                <circle cx="172" cy="24" r="18" fill="#fff" />
                <circle cx="172" cy="19" r="6" fill="#13A9E9" />
                <path d="M161 35c1-13 21-13 22 0z" fill="#13A9E9" />
            </g>
        </>
    ),
};

const SCENES: Record<string, ReactNode> = { ...ART, ...MORE };

export function Art({
    service,
    labels = false,
}: {
    service: Service;
    /** Sub-service names in the automatic scene: only where large enough to read. */
    labels?: boolean;
}) {
    return (
        <svg
            className="osl-art"
            viewBox="0 0 300 180"
            aria-hidden="true"
            focusable="false"
        >
            {(service.scene && SCENES[service.scene]) || (
                <AutoScene service={service} labels={labels} />
            )}
        </svg>
    );
}
