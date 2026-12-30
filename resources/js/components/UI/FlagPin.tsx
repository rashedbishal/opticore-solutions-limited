/**
 * A map pin carrying a country's flag, for the office addresses. Decoration only:
 * the country's name is always written beside it.
 */
import { useId } from 'react';

const STRIPE = 14.8 / 13;

export function FlagPin({
    country,
    className,
}: {
    country: 'bd' | 'us';
    className?: string;
}) {
    const circle = useId();

    return (
        <svg
            viewBox="0 0 24 30"
            className={className}
            aria-hidden="true"
            focusable="false"
        >
            <path
                d="M12 .5C5.6.5.5 5.6.5 12c0 6.8 7.4 11.8 11.5 17.5z"
                fill="#a3abab"
            />
            <path
                d="M12 .5C18.4.5 23.5 5.6 23.5 12c0 6.8-7.4 11.8-11.5 17.5z"
                fill="#dedede"
            />
            <circle cx="12" cy="12" r="8.8" fill="#b9c1bf" />
            <clipPath id={circle}>
                <circle cx="12" cy="12" r="7.4" />
            </clipPath>
            <g clipPath={`url(#${circle})`}>
                {country === 'bd' ? (
                    <>
                        <path d="M4 4h16v16H4z" fill="#006a4e" />
                        <circle cx="11.4" cy="12" r="3.7" fill="#f42a41" />
                    </>
                ) : (
                    <>
                        <path d="M4 4h16v16H4z" fill="#fff" />
                        {[0, 2, 4, 6, 8, 10, 12].map((row) => (
                            <rect
                                key={row}
                                x="4"
                                y={4.6 + row * STRIPE}
                                width="16"
                                height={STRIPE}
                                fill="#b22234"
                            />
                        ))}
                        <rect
                            x="4"
                            y="4"
                            width="8.6"
                            height={0.6 + 7 * STRIPE}
                            fill="#3c3b6e"
                        />
                        {[
                            [6.8, 7],
                            [9, 7],
                            [11, 7],
                            [5.8, 8.9],
                            [7.9, 8.9],
                            [10, 8.9],
                            [6.8, 10.8],
                            [9, 10.8],
                            [11, 10.8],
                        ].map(([x, y]) => (
                            <circle
                                key={`${x} ${y}`}
                                cx={x}
                                cy={y}
                                r=".5"
                                fill="#fff"
                            />
                        ))}
                    </>
                )}
            </g>
        </svg>
    );
}
