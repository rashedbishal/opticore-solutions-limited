/**
 * Scenes for services the company may add. Their motion is built from the
 * "sc-" loops in scenes.css; "--d" sets each part's turn.
 */
import type { CSSProperties, ReactNode } from 'react';

const d = (turn: number, more: CSSProperties = {}) =>
    ({ '--d': turn, ...more }) as CSSProperties;

const ink = { fill: 'var(--ink)' };

export const MORE: Record<string, ReactNode> = {
    photography: (
        <>
            <g className="sc-bob">
                <rect
                    x="112"
                    y="42"
                    width="44"
                    height="20"
                    rx="6"
                    fill="#2452D9"
                />
                <rect
                    x="78"
                    y="54"
                    width="144"
                    height="96"
                    rx="16"
                    fill="#2452D9"
                />
                <circle cx="150" cy="102" r="38" fill="#fff" />
                <circle cx="150" cy="102" r="28" fill="#080B3A" />
                <circle
                    className="sc-spin"
                    cx="150"
                    cy="102"
                    r="19"
                    fill="none"
                    stroke="#35D0F5"
                    strokeWidth="8"
                    strokeDasharray="14 6"
                />
                <circle cx="142" cy="94" r="5" fill="#fff" />
                <rect
                    x="192"
                    y="66"
                    width="18"
                    height="10"
                    rx="3"
                    fill="#35D0F5"
                />
            </g>
            <circle className="sc-flash" cx="201" cy="71" r="34" fill="#fff" />
            {[
                [14, 26, -9],
                [236, 108, 8],
            ].map(([x, y, turn], i) => (
                <g key={x} className="sc-appear" style={d(i * 3)}>
                    <g transform={`rotate(${turn} ${x + 25} ${y + 28})`}>
                        <rect
                            x={x}
                            y={y}
                            width="50"
                            height="56"
                            rx="5"
                            fill="#fff"
                        />
                        <rect
                            x={x + 5}
                            y={y + 5}
                            width="40"
                            height="36"
                            rx="3"
                            fill="#A52BFA"
                        />
                        <path
                            d={`M${x + 5} ${y + 41}l14-18 9 10 7-7 10 15z`}
                            fill="#35D0F5"
                        />
                    </g>
                </g>
            ))}
        </>
    ),
    writing: (
        <>
            <rect x="72" y="8" width="156" height="166" rx="12" fill="#fff" />
            <rect
                className="sc-type"
                style={d(0)}
                x="90"
                y="28"
                width="92"
                height="12"
                rx="6"
                fill="#080B3A"
            />
            {[58, 74, 90, 106, 122, 138, 154].map((y, i) => (
                <rect
                    key={y}
                    className="sc-type"
                    style={d(i + 1)}
                    x="90"
                    y={y}
                    width={i % 3 === 2 ? 74 : 120}
                    height="6"
                    rx="3"
                    fill={i === 3 ? '#A52BFA' : '#C9CDE0'}
                />
            ))}
            <g
                className="sc-travel"
                style={d(0, { '--x': '-70px', '--y': '60px' } as CSSProperties)}
            >
                <path d="M214 74l34-52 16 10-34 52-18 10z" fill="#2452D9" />
                <path d="M212 94l2-20 16 10z" fill="#35D0F5" />
            </g>
        </>
    ),
    app: (
        <>
            <rect
                x="106"
                y="4"
                width="88"
                height="172"
                rx="18"
                fill="#080B3A"
                stroke="#35D0F5"
                strokeWidth="2"
            />
            <rect x="134" y="10" width="32" height="6" rx="3" fill="#2a2f6b" />
            <rect
                className="sc-appear"
                style={d(0)}
                x="116"
                y="24"
                width="68"
                height="40"
                rx="8"
                fill="#2452D9"
            />
            {[0, 1, 2].map((i) => (
                <g key={i} className="sc-appear" style={d(i + 1)}>
                    <rect
                        x="116"
                        y={72 + i * 26}
                        width="68"
                        height="20"
                        rx="6"
                        fill="#fff"
                    />
                    <circle cx="127" cy={82 + i * 26} r="5" fill="#A52BFA" />
                    <rect
                        x="138"
                        y={79 + i * 26}
                        width="36"
                        height="5"
                        rx="2.5"
                        fill="#080B3A"
                    />
                </g>
            ))}
            <rect
                x="124"
                y="156"
                width="52"
                height="10"
                rx="5"
                fill="#35D0F5"
            />
            <g
                className="sc-travel"
                style={d(0, { '--x': '-6px', '--y': '-72px' } as CSSProperties)}
            >
                <circle
                    className="sc-ripple"
                    cx="160"
                    cy="160"
                    r="9"
                    fill="none"
                    stroke="#fff"
                    strokeWidth="2"
                />
                <circle cx="160" cy="160" r="8" fill="#fff" opacity=".8" />
            </g>
            <g className="sc-appear" style={d(5)}>
                <rect
                    x="200"
                    y="30"
                    width="74"
                    height="30"
                    rx="10"
                    fill="#fff"
                />
                <circle cx="215" cy="45" r="7" fill="#7925E8" />
                <rect
                    x="228"
                    y="42"
                    width="36"
                    height="6"
                    rx="3"
                    fill="#C9CDE0"
                />
            </g>
        </>
    ),
    branding: (
        <>
            <g className="sc-bob">
                <circle cx="150" cy="90" r="42" fill="#7925E8" />
                <circle
                    cx="150"
                    cy="90"
                    r="18"
                    fill="none"
                    stroke="#fff"
                    strokeWidth="9"
                />
            </g>
            <g className="sc-appear" style={d(0)}>
                <rect x="18" y="22" width="76" height="46" rx="6" fill="#fff" />
                <circle cx="34" cy="38" r="7" fill="#7925E8" />
                <rect
                    x="30"
                    y="52"
                    width="48"
                    height="5"
                    rx="2.5"
                    fill="#080B3A"
                />
            </g>
            <g className="sc-appear" style={d(2)}>
                <path d="M220 34h46l-7 52h-32z" fill="#fff" />
                <circle cx="243" cy="60" r="10" fill="#2452D9" />
            </g>
            <g className="sc-appear" style={d(4)}>
                <path d="M36 118h56l6 50H30z" fill="#35D0F5" />
                <path
                    d="M50 118c0-22 28-22 28 0"
                    fill="none"
                    stroke="#35D0F5"
                    strokeWidth="5"
                />
                <circle cx="64" cy="142" r="9" fill="#fff" />
            </g>
            <g className="sc-appear" style={d(6)}>
                <rect
                    x="214"
                    y="112"
                    width="52"
                    height="60"
                    rx="6"
                    fill="#A52BFA"
                />
                <circle cx="240" cy="136" r="11" fill="#fff" />
                <rect
                    x="224"
                    y="156"
                    width="32"
                    height="5"
                    rx="2.5"
                    fill="#fff"
                />
            </g>
        </>
    ),
    audio: (
        <>
            {[0, 1].map((i) => (
                <circle
                    key={i}
                    className="sc-ripple"
                    style={d(i * 2.5, { stroke: 'var(--ink)' })}
                    cx="150"
                    cy="66"
                    r="40"
                    fill="none"
                    strokeWidth="2"
                />
            ))}
            <rect
                x="130"
                y="22"
                width="40"
                height="78"
                rx="20"
                fill="#35D0F5"
            />
            <path
                d="M116 72c0 50 68 50 68 0M150 110v22M128 134h44"
                fill="none"
                style={{ stroke: 'var(--ink)' }}
                strokeWidth="6"
                strokeLinecap="round"
            />
            {Array.from({ length: 36 }, (_, i) => (
                <rect
                    key={i}
                    className="sc-bar"
                    style={d(i % 7, ink)}
                    x={24 + i * 7.1}
                    y="148"
                    width="4"
                    height="28"
                    rx="2"
                />
            ))}
        </>
    ),
    commerce: (
        <>
            {[
                [120, '#35D0F5'],
                [142, '#A52BFA'],
                [164, '#2452D9'],
            ].map(([x, fill], i) => (
                <rect
                    key={x}
                    className="sc-drop"
                    style={d(i * 3)}
                    x={x}
                    y="66"
                    width="24"
                    height="24"
                    rx="5"
                    fill={fill as string}
                />
            ))}
            <path d="M92 80h116l10 92H82z" fill="#7925E8" />
            <path
                d="M126 80c0-36 48-36 48 0"
                fill="none"
                stroke="#7925E8"
                strokeWidth="7"
            />
            <circle
                cx="150"
                cy="126"
                r="17"
                fill="none"
                stroke="#fff"
                strokeWidth="8"
            />
            <g className="sc-appear" style={d(6)}>
                <circle cx="232" cy="48" r="22" fill="#fff" />
                <path
                    d="M221 48l8 8 15-16"
                    fill="none"
                    stroke="#2452D9"
                    strokeWidth="5"
                    strokeLinecap="round"
                />
            </g>
        </>
    ),
    cloud: (
        <>
            <g className="sc-bob">
                <path
                    d="M104 78a30 30 0 016-59 44 44 0 0182-2 32 32 0 014 61z"
                    fill="#35D0F5"
                />
            </g>
            {[110, 150, 190].map((x, i) => (
                <circle
                    key={x}
                    className="sc-flow"
                    style={d(i * 3)}
                    cx={x}
                    cy="112"
                    r="6"
                    fill="#A52BFA"
                />
            ))}
            {[118, 148].map((y, row) => (
                <g key={y}>
                    <rect
                        x="78"
                        y={y}
                        width="144"
                        height="24"
                        rx="7"
                        fill="#080B3A"
                        stroke="#35D0F5"
                        strokeWidth="1.5"
                    />
                    {[94, 108, 122].map((x, i) => (
                        <circle
                            key={x}
                            className="sc-blink"
                            style={d(i + row * 3)}
                            cx={x}
                            cy={y + 12}
                            r="4"
                            fill="#35D0F5"
                        />
                    ))}
                    <rect
                        x="150"
                        y={y + 9}
                        width="56"
                        height="6"
                        rx="3"
                        fill="#2452D9"
                    />
                </g>
            ))}
        </>
    ),
};
