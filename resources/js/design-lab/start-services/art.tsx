/**
 * One flat drawing per tile, in SVG. Parts marked "pop" arrive one after
 * another when the page opens ("--d" is their turn); "float" and "slide" keep
 * moving quietly, and "lift" responds to the pointer. No numbers or claims are
 * drawn: these are pictures, not data.
 */
import type { CSSProperties, ReactNode } from 'react';

const d = (turn: number) => ({ '--d': turn }) as CSSProperties;

const ART: Record<string, ReactNode> = {
    'graphic-design': (
        <>
            <g className="pop" style={d(0)}>
                <rect
                    x="55"
                    y="22"
                    width="190"
                    height="136"
                    rx="14"
                    fill="#fff"
                />
                <path
                    className="draw"
                    d="M82 128C110 40 160 150 214 62"
                    pathLength={1}
                    fill="none"
                    stroke="#080B3A"
                    strokeWidth="4"
                    strokeLinecap="round"
                />
            </g>
            <g className="lift">
                <g
                    className="pop"
                    style={d(2)}
                    fill="#fff"
                    stroke="#7925E8"
                    strokeWidth="3"
                >
                    <rect x="75" y="121" width="14" height="14" rx="3" />
                    <rect x="207" y="55" width="14" height="14" rx="3" />
                    <path d="M122 72l66 40" />
                    <circle cx="122" cy="72" r="6" />
                    <circle cx="188" cy="112" r="6" />
                </g>
            </g>
            <g className="float">
                <g className="pop" style={d(3)}>
                    <circle cx="44" cy="52" r="20" fill="#A52BFA" />
                    <circle cx="44" cy="96" r="20" fill="#2452D9" />
                    <circle cx="44" cy="140" r="20" fill="#35D0F5" />
                </g>
            </g>
        </>
    ),
    'video-editing': (
        <>
            <g className="float">
                <g className="pop" style={d(1)}>
                    <circle
                        cx="208"
                        cy="70"
                        r="52"
                        fill="#fff"
                        fillOpacity=".16"
                    />
                    <circle cx="208" cy="70" r="36" fill="#fff" />
                    <path d="M197 52l30 18-30 18z" fill="#7925E8" />
                </g>
            </g>
            <g className="pop" style={d(2)}>
                <rect
                    x="30"
                    y="134"
                    width="240"
                    height="30"
                    rx="8"
                    fill="#fff"
                    fillOpacity=".14"
                />
                <rect
                    x="36"
                    y="140"
                    width="58"
                    height="18"
                    rx="4"
                    fill="#35D0F5"
                />
                <rect
                    x="98"
                    y="140"
                    width="92"
                    height="18"
                    rx="4"
                    fill="#fff"
                />
                <rect
                    x="194"
                    y="140"
                    width="50"
                    height="18"
                    rx="4"
                    fill="#A52BFA"
                />
            </g>
            <g className="slide">
                <path d="M62 126h16l-8 10zM69 134h2v36h-2z" fill="#fff" />
            </g>
        </>
    ),
    '3d-production': (
        <>
            <ellipse
                cx="150"
                cy="160"
                rx="86"
                ry="12"
                fill="#080B3A"
                opacity=".07"
            />
            <g className="float">
                <g className="pop" style={d(1)}>
                    <path d="M150 34l58 32-58 32-58-32z" fill="#9BB2F2" />
                    <path d="M92 66l58 32v62l-58-32z" fill="#2452D9" />
                    <path d="M208 66l-58 32v62l58-32z" fill="#17379A" />
                </g>
            </g>
            <g className="lift">
                <g className="pop" style={d(3)}>
                    <circle cx="246" cy="52" r="24" fill="#35D0F5" />
                    <circle cx="238" cy="44" r="7" fill="#fff" opacity=".6" />
                </g>
            </g>
            <g className="pop" style={d(4)}>
                <path d="M46 110l26 44H20z" fill="#A52BFA" />
            </g>
        </>
    ),
    'web-development': (
        <>
            <g className="pop" style={d(1)}>
                <rect
                    x="30"
                    y="16"
                    width="240"
                    height="150"
                    rx="14"
                    fill="#fff"
                    fillOpacity=".1"
                />
                <circle cx="48" cy="33" r="4" fill="#35D0F5" />
                <circle cx="62" cy="33" r="4" fill="#A52BFA" />
                <circle cx="76" cy="33" r="4" fill="#fff" />
            </g>
            <g className="pop" style={d(2)}>
                <rect
                    x="46"
                    y="50"
                    width="208"
                    height="46"
                    rx="8"
                    fill="#2452D9"
                />
                <rect x="60" y="64" width="96" height="8" rx="4" fill="#fff" />
                <rect
                    x="60"
                    y="78"
                    width="60"
                    height="6"
                    rx="3"
                    fill="#fff"
                    opacity=".5"
                />
            </g>
            <g className="lift">
                <g className="pop" style={d(3)}>
                    <rect
                        x="46"
                        y="106"
                        width="62"
                        height="46"
                        rx="8"
                        fill="#35D0F5"
                    />
                </g>
                <g className="pop" style={d(4)}>
                    <rect
                        x="119"
                        y="106"
                        width="62"
                        height="46"
                        rx="8"
                        fill="#7925E8"
                    />
                </g>
                <g className="pop" style={d(5)}>
                    <rect
                        x="192"
                        y="106"
                        width="62"
                        height="46"
                        rx="8"
                        fill="#A52BFA"
                    />
                </g>
            </g>
            <g className="float">
                <path d="M232 128l30 34-15 1-7 14z" fill="#fff" />
            </g>
        </>
    ),
    'digital-marketing': (
        <>
            {[38, 62, 52, 86, 78, 112, 136].map((height, i) => (
                <rect
                    key={height}
                    className="grow"
                    style={d(i)}
                    x={24 + i * 38}
                    y={166 - height}
                    width="24"
                    height={height}
                    rx="7"
                    fill={i === 6 ? '#2452D9' : '#C5E9F9'}
                />
            ))}
            <path
                className="draw"
                d="M36 112L74 90l38 8 38-36 38 6 38-36 38-22"
                pathLength={1}
                fill="none"
                stroke="#080B3A"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeLinejoin="round"
            />
            <g className="float">
                <g className="pop" style={d(6)}>
                    <circle cx="264" cy="10" r="9" fill="#13A9E9" />
                </g>
            </g>
        </>
    ),
};

export function Art({ slug }: { slug: string }) {
    return (
        <svg
            className="osl-art"
            viewBox="0 0 300 180"
            aria-hidden="true"
            focusable="false"
        >
            {ART[slug]}
        </svg>
    );
}
