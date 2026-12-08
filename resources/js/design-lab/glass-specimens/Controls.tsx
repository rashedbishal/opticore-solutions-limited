import type { GlassMenuItem } from '../glass-theme/react/GlassMenu';
import type { ReactNode } from 'react';
import { useRef, useState } from 'react';
import { PROJECTS, SERVICES } from '../glass-home/content';
import { ATLAS_GRID, buildAtlas } from '../glass-home/galaxy/tileArt';
import { GlassButton } from '../glass-theme/react/components';
import { GlassMenu } from '../glass-theme/react/GlassMenu';
import { GlassSidebar } from '../glass-theme/react/GlassSidebar';
import { GlassSlider } from '../glass-theme/react/GlassSlider';
import { GlassToggle } from '../glass-theme/react/GlassToggle';
import { usePainter } from '../glass-theme/react/usePainter';

/** Our own simple line icons, one per service, in order. */
const ICONS = [
    // Video: a frame with a play mark.
    'M4 6h16v12H4zM10 9.5l5 2.5-5 2.5z',
    // Web: angle brackets.
    'M8.5 7L3.5 12l5 5M15.5 7l5 5-5 5',
    // Brand: a diamond.
    'M12 3.5L20.5 12 12 20.5 3.5 12z',
    // Social: three joined dots.
    'M3.5 12a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0M15 6a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0M15 18a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0M8.3 10.9l7-3.8M8.3 13.1l7 3.8',
    // 3D: a cube.
    'M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9',
];

const ITEMS: GlassMenuItem[] = SERVICES.map((service, i) => ({
    label: service.title,
    icon: (
        <svg
            viewBox="0 0 24 24"
            width="20"
            height="20"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <path d={ICONS[i % ICONS.length]} />
        </svg>
    ),
}));

/** Project tiles shown beside the sidebar. */
const TILES = 4;
const TILE = 112;
const GAP = 12;

function Section({ title, children }: { title: string; children: ReactNode }) {
    return (
        <section className="flex flex-col items-center gap-6 py-14">
            <h2 className="text-2xl font-semibold text-(--gl-ink-active)">
                {title}
            </h2>
            {children}
        </section>
    );
}

/** PLACEHOLDER artwork, drawn behind the glass so it colours the edge. */
function Artwork() {
    const slot = useRef<HTMLDivElement>(null);
    const [atlas] = useState(() => buildAtlas(PROJECTS.slice(0, TILES)));

    usePainter({
        key: () => {
            const box = slot.current?.getBoundingClientRect();

            return box ? `${box.left} ${box.top}` : '';
        },
        draw: (ctx) => {
            const box = slot.current?.getBoundingClientRect();

            if (!box) {
                return;
            }

            const cell = atlas.width / ATLAS_GRID;

            for (let i = 0; i < TILES; i++) {
                const x = box.left + (i % 2) * (TILE + GAP);
                const y = box.top + Math.floor(i / 2) * (TILE + GAP);
                ctx.save();
                ctx.beginPath();
                ctx.roundRect(x, y, TILE, TILE, 18);
                ctx.clip();
                ctx.drawImage(atlas, i * cell, 0, cell, cell, x, y, TILE, TILE);
                ctx.restore();
            }
        },
    });

    return (
        <div
            ref={slot}
            aria-hidden="true"
            className="shrink-0"
            style={{ width: TILE * 2 + GAP, height: TILE * 2 + GAP }}
        />
    );
}

/** The reference clip's controls, as reusable glass components. */
export function Controls() {
    const [on, setOn] = useState(true);
    const [level, setLevel] = useState(55);
    const [hue, setHue] = useState(40);
    const [page, setPage] = useState(0);

    return (
        <div className="pb-24">
            <Section title="Press">
                <GlassButton
                    label="Add"
                    ariaLabel="Add"
                    mark="plus"
                    className="h-16 w-16 shrink-0"
                />
            </Section>
            <Section title="Toggle">
                <GlassToggle checked={on} onChange={setOn} label="Example" />
            </Section>
            <Section title="Value slider">
                <GlassSlider value={level} onChange={setLevel} label="Level" />
            </Section>
            <Section title="Colour slider">
                <GlassSlider
                    value={hue}
                    onChange={setHue}
                    label="Colour"
                    variant="color"
                />
            </Section>
            <Section title="Toolbar to menu">
                <GlassMenu items={ITEMS} label="Services" />
            </Section>
            <Section title="Sidebar">
                <div className="flex flex-wrap items-center justify-center gap-5">
                    <GlassSidebar
                        items={ITEMS}
                        selected={page}
                        onSelect={setPage}
                        label="Example sidebar"
                    />
                    <Artwork />
                </div>
            </Section>
        </div>
    );
}
