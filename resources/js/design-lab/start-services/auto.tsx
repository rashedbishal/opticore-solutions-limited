/**
 * The scene a service gets when none is chosen: its own icon at the centre,
 * with its sub-services lighting up around it in turn.
 */
import type { Service } from './data';
import type { CSSProperties } from 'react';

const PLACES = [
    [58, 30],
    [242, 30],
    [52, 90],
    [248, 90],
    [58, 150],
    [242, 150],
];

const short = (name: string) =>
    name.length > 17 ? `${name.slice(0, 16)}…` : name;

export function AutoScene({
    service,
    labels,
}: {
    service: Service;
    labels: boolean;
}) {
    return (
        <>
            {[0, 1].map((i) => (
                <circle
                    key={i}
                    className="sc-ripple"
                    style={
                        {
                            '--d': i * 2.5,
                            stroke: 'var(--ink)',
                        } as CSSProperties
                    }
                    cx="150"
                    cy="90"
                    r="38"
                    fill="none"
                    strokeWidth="2"
                />
            ))}
            <g className="sc-bob">
                <circle cx="150" cy="90" r="36" fill="#fff" />
                {service.icon && (
                    <g
                        transform="translate(129 69) scale(1.75)"
                        fill="none"
                        stroke="#7925E8"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        dangerouslySetInnerHTML={{ __html: service.icon }}
                    />
                )}
            </g>
            {service.items.slice(0, PLACES.length).map((item, i) => {
                const [x, y] = PLACES[i];

                return (
                    <g
                        key={item.name}
                        className="sc-appear"
                        style={{ '--d': i } as CSSProperties}
                    >
                        <rect
                            x={x - 52}
                            y={y - 13}
                            width="104"
                            height="26"
                            rx="13"
                            fill="#fff"
                        />
                        {labels ? (
                            <text
                                x={x}
                                y={y + 3.5}
                                textAnchor="middle"
                                fontSize="10"
                                fontWeight="600"
                                fill="#080B3A"
                            >
                                {short(item.name)}
                            </text>
                        ) : (
                            <>
                                <circle
                                    cx={x - 34}
                                    cy={y}
                                    r="6"
                                    fill="#A52BFA"
                                />
                                <rect
                                    x={x - 20}
                                    y={y - 3}
                                    width="56"
                                    height="6"
                                    rx="3"
                                    fill="#C9CDE0"
                                />
                            </>
                        )}
                    </g>
                );
            })}
        </>
    );
}
