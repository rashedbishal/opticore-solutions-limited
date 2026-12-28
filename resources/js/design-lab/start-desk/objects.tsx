/**
 * The five things lying on the desk, one per service: a swatch card, a sticky
 * note, a clapperboard, graph paper and an index card. Each is drawn by hand on
 * a 200 × 200 sheet; the "wobble" filter keeps the lines from looking ruled.
 */
import type { ReactNode } from 'react';

const ink = (d: string, key?: string) => (
    <path key={key ?? d} className="osl-ink" d={d} pathLength={1} />
);

/** A strip of masking tape, holding a sheet down. */
const tape = (x: number, y: number, turn: number) => (
    <path
        className="osl-tape"
        transform={`translate(${x} ${y}) rotate(${turn})`}
        d="M-30-10l5 4-4 5 5 5-5 6h60l-4-6 5-5-5-5 4-4z"
    />
);

const OBJECTS: Record<string, ReactNode> = {
    'graphic-design': (
        <>
            <path className="osl-paper" d="M30 22l142 5-4 152-141-3z" />
            <g className="osl-move">
                <path className="osl-wash" d="M44 40l36 1-1 46-36-1z" />
                <path className="osl-wash soft" d="M86 41l36 1-1 46-36-1z" />
                <path className="osl-wash faint" d="M128 42l34 1-1 46-34-1z" />
            </g>
            {ink('M43 39l38 2-2 47-37-1z')}
            {ink('M86 40l37 3-2 46-36-2z')}
            {ink('M128 41l35 2-1 47-35-2z')}
            {ink('M46 160C62 104 106 158 126 116')}
            {ink('M126 116l24-32 12 9-24 33-15 6z')}
            {ink('M141 95l12 9M126 116l3 16')}
            {tape(100, 24, -4)}
        </>
    ),
    'digital-marketing': (
        <>
            <path
                className="osl-paper tint"
                d="M28 30l146-4 3 126-30 26-117-2z"
            />
            {ink('M147 178l2-28 28 2')}
            <g className="osl-move">
                <path className="osl-wash" d="M60 90l66-38 8 80-68-18z" />
            </g>
            {ink('M58 88l68-40c14 20 18 62 9 86l-70-19z')}
            {ink('M58 88l-16 3c-4 8-3 18 3 24l20 0')}
            {ink('M64 116l10 34 18-2-12-30')}
            {ink('M150 70l18-10M154 92h22M149 113l17 9')}
            {tape(96, 30, 3)}
        </>
    ),
    'video-editing': (
        <>
            <path className="osl-paper" d="M26 70l150 3-3 108-146-2z" />
            <g className="osl-move clap">
                <path className="osl-paper" d="M27 44l148-8 3 26-149 6z" />
                <path
                    className="osl-wash"
                    d="M48 44l20-1-14 22-20 1zM92 41l20-1-14 23-20 1zM136 39l20-1-13 22-20 1z"
                />
                {ink('M26 45l149-10 3 27-150 7z')}
                {ink('M55 43L40 68M99 40L84 66M143 37l-14 26')}
            </g>
            {ink('M27 70l149 2-3 108-145-3z')}
            {ink('M40 100h122M41 128h120M92 128l-1 38')}
            {ink('M84 82l22 7-22 8z')}
            {ink('M52 145c8-8 14 8 24-2M106 150c12-6 22 4 40-4')}
        </>
    ),
    '3d-production': (
        <>
            <path className="osl-paper" d="M22 30l152-7 7 148-155 8z" />
            <path
                className="osl-grid"
                d="M50 29l4 147M80 27l3 148M112 26l3 147M144 25l4 148M24 62l152-6M25 94l153-6M26 126l154-6M27 156l153-6"
            />
            <g className="osl-move">
                <path className="osl-wash" d="M101 101l52-28 1 58-53 32z" />
                <path className="osl-wash soft" d="M49 73l52 28v62l-52-32z" />
                {ink('M101 40l52 33 1 58-53 32-52-32V73z')}
                {ink('M49 73l52 28 52-28M101 101v62')}
            </g>
            {tape(40, 34, -38)}
            {tape(164, 30, 40)}
        </>
    ),
    'web-development': (
        <>
            <path className="osl-paper" d="M20 40l162-3-3 130-157 4z" />
            {ink('M19 39l163-2-3 130-157 4z')}
            {ink('M20 66l161-3')}
            {ink(
                'M32 52a4 4 0 108 0 4 4 0 10-8 0M46 52a4 4 0 108 0 4 4 0 10-8 0M60 51a4 4 0 108 0 4 4 0 10-8 0',
            )}
            <g className="osl-move">
                <path className="osl-wash" d="M36 82l58-2 1 66-57 2z" />
            </g>
            {ink('M36 81l59-2 1 68-59 2z')}
            {ink('M108 88h56M108 104c18-3 34 2 52-1M108 120h40')}
            {ink('M118 136l-12 12 12 11M146 134l13 12-12 13M137 132l-10 30')}
            {tape(100, 40, 2)}
        </>
    ),
};

export function DeskObject({ slug }: { slug: string }) {
    return (
        <svg
            className="osl-object-art"
            viewBox="0 0 200 200"
            aria-hidden="true"
            focusable="false"
        >
            {OBJECTS[slug]}
        </svg>
    );
}
