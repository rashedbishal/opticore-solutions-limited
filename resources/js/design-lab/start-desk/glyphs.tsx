/**
 * One small line drawing per sub-service, on a 64 × 64 grid. Each has its
 * lines (drawn on when the service opens) and one accent part in the service
 * colour that moves a little on hover. Plain SVG: no images, no libraries.
 */
import type { ReactNode } from 'react';

export type GlyphName = keyof typeof GLYPHS;

/** pathLength=1 lets one dash animation draw any shape, whatever its size. */
const L = (d: string) => <path d={d} pathLength={1} />;

const GLYPHS = {
    logo: [
        <>
            {L('M11 48C14 18 34 40 38 26S50 12 54 16')}
            {L('M27 21L49 31')}
            {L('M7 45h8v8H7z')}
            {L('M50 12h8v8h-8z')}
        </>,
        <>
            <circle cx="38" cy="26" r="4.500" />
            <circle cx="27" cy="21" r="3" />
            <circle cx="49" cy="31" r="3" />
        </>,
    ],
    identity: [
        <>
            {L('M12 12h18v40H12z')}
            {L('M34 12h18v18H34z')}
            {L('M34 34h18v18H34z')}
        </>,
        <circle cx="21" cy="43" r="5" />,
    ],
    packaging: [
        <>
            {L('M32 10l20 10v24L32 54 12 44V20z')}
            {L('M12 20l20 10 20-10')}
            {L('M32 30v24')}
        </>,
        <path d="M22 15l20 10v8l-6 3v-8L16 18z" />,
    ],
    social: [
        <>
            {L('M14 10h36v44H14z')}
            {L('M14 40h36')}
            {L('M20 47h12')}
        </>,
        <path d="M32 34s-10-5.500-10-12a5 5 0 0 1 10-2 5 5 0 0 1 10 2c0 6.500-10 12-10 12z" />,
    ],
    print: [
        <>
            {L('M20 24V10h24v14')}
            {L('M20 44h-8V24h40v20h-8')}
            {L('M20 36h24v18H20z')}
            {L('M26 45h12')}
        </>,
        <circle cx="44" cy="30" r="3" />,
    ],
    retouch: [
        <>
            {L('M10 14h36v36H10z')}
            {L('M10 42l12-12 14 14')}
        </>,
        <path d="M48 8l2.500 7.500L58 18l-7.500 2.500L48 28l-2.500-7.500L38 18l7.500-2.500z" />,
    ],
    seo: [
        <>
            {L('M28 46a18 18 0 1 1 0-36 18 18 0 0 1 0 36z')}
            {L('M42 42l12 12')}
            {L('M19 32l7-7 5 5 8-9')}
        </>,
        <circle cx="39" cy="21" r="3.500" />,
    ],
    community: [
        <>
            {L('M24 22L40 16')}
            {L('M24 30l16 14')}
            {L('M46 22v18')}
            {L('M46 6a8 8 0 1 1 0 16 8 8 0 0 1 0-16z')}
            {L('M46 40a8 8 0 1 1 0 16 8 8 0 0 1 0-16z')}
        </>,
        <circle cx="17" cy="26" r="9" />,
    ],
    ads: [
        <>
            {L('M12 26h10l24-14v40L22 38H12z')}
            {L('M18 38l4 16h8l-4-14')}
        </>,
        <path d="M51 22a12 12 0 0 1 0 20z" />,
    ],
    content: [
        <>
            {L('M14 8h26l10 10v38H14z')}
            {L('M40 8v10h10')}
            {L('M22 30h20')}
            {L('M22 38h20')}
            {L('M22 46h12')}
        </>,
        <path d="M22 17h10v6H22z" />,
    ],
    email: [
        <>
            {L('M8 18h44v32H8z')}
            {L('M8 18l22 18 22-18')}
        </>,
        <circle cx="52" cy="17" r="7" />,
    ],
    reels: [
        <>
            {L('M18 8h28v48H18z')}
            {L('M27 50h10')}
        </>,
        <path d="M27 22l14 9-14 9z" />,
    ],
    youtube: [
        <>
            {L('M8 12h48v32H8z')}
            {L('M8 54h48')}
        </>,
        <>
            <path d="M27 20l13 8-13 8z" />
            <circle cx="24" cy="54" r="4" />
        </>,
    ],
    corporate: [
        <>
            {L('M10 54V14h24v40')}
            {L('M34 28h20v26')}
            {L('M6 54h52')}
            {L('M17 23h10')}
            {L('M17 32h10')}
            {L('M17 41h10')}
        </>,
        <circle cx="44" cy="40" r="6" />,
    ],
    motion: [
        <>
            {L('M8 50C20 50 22 14 34 14s12 24 22 24')}
            {L('M8 46v8')}
            {L('M56 34v8')}
        </>,
        <circle cx="34" cy="14" r="7" />,
    ],
    grading: [
        <>
            {L('M24 40a14 14 0 1 1 0-28 14 14 0 0 1 0 28z')}
            {L('M40 40a14 14 0 1 1 0-28 14 14 0 0 1 0 28z')}
            {L('M32 52a14 14 0 1 1 0-28 14 14 0 0 1 0 28z')}
        </>,
        <circle cx="32" cy="30" r="5" />,
    ],
    modeling: [
        <>
            {L('M32 8l22 12v24L32 56 10 44V20z')}
            {L('M10 20l22 12 22-12')}
            {L('M32 32v24')}
        </>,
        <>
            <circle cx="32" cy="8" r="3.500" />
            <circle cx="54" cy="44" r="3.500" />
            <circle cx="10" cy="44" r="3.500" />
        </>,
    ],
    arch: [
        <>
            {L('M8 54h48')}
            {L('M14 54V28l18-14 18 14v26')}
            {L('M26 54V40a6 6 0 0 1 12 0v14')}
        </>,
        <circle cx="51" cy="13" r="6" />,
    ],
    render: [
        <>
            {L('M24 14h16v8l4 8v24H20V30l4-8z')}
            {L('M8 54h48')}
            {L('M27 34v14')}
        </>,
        <path d="M52 6l2 8 8 2-8 2-2 8-2-8-8-2 8-2z" />,
    ],
    animation: [
        <>
            {L('M6 54h52')}
            {L('M8 52C12 24 22 24 26 52')}
            {L('M26 52C30 34 36 32 40 36')}
            {L('M52 10v-4')}
            {L('M60 16l4-3')}
        </>,
        <circle cx="46" cy="28" r="10" />,
    ],
    app: [
        <>
            {L('M8 12h48v40H8z')}
            {L('M8 22h48')}
            {L('M22 22v30')}
        </>,
        <path d="M29 30h20v14H29z" />,
    ],
    commerce: [
        <>
            {L('M14 22h36l-3 32H17z')}
            {L('M24 28v-8a8 8 0 0 1 16 0v8')}
        </>,
        <circle cx="32" cy="42" r="6" />,
    ],
    cms: [
        <>
            {L('M10 10h44v12H10z')}
            {L('M10 28h20v26H10z')}
            {L('M36 30h18')}
            {L('M36 40h12')}
        </>,
        <path d="M50 38l7 7-13 13h-7v-7z" />,
    ],
    landing: [
        <>
            {L('M12 8h40v48H12z')}
            {L('M20 18h24')}
            {L('M25 26h14')}
        </>,
        <path d="M22 36h20v9H22z" />,
    ],
    maintenance: [
        <>
            {L('M50 24a19 19 0 0 0-34-3')}
            {L('M14 40a19 19 0 0 0 34 3')}
            {L('M15 10v12h12')}
            {L('M49 54V42H37')}
        </>,
        <circle cx="32" cy="32" r="6" />,
    ],
} satisfies Record<string, [ReactNode, ReactNode]>;

export function Glyph({ name }: { name: GlyphName }) {
    const [lines, accent] = GLYPHS[name];

    return (
        <svg
            className="osl-svc-glyph"
            viewBox="0 0 64 64"
            aria-hidden="true"
            focusable="false"
        >
            <g className="osl-svc-glyph-accent">{accent}</g>
            <g className="osl-svc-glyph-ghost">{lines}</g>
            <g className="osl-svc-glyph-lines">{lines}</g>
        </svg>
    );
}
