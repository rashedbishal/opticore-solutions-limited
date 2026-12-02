import type { GlassMode, GlassTheme, TuneName } from '../tokens';
import { useState } from 'react';
import { glassTheme, TUNES } from '../tokens';
import { useGlassTheme } from './GlassStage';

type Slider = [
    path: string,
    label: string,
    min: number,
    max: number,
    step: number,
];

function groups(mode: GlassMode): { title: string; sliders: Slider[] }[] {
    const l = `lighting.${mode}`;

    return [
        {
            title: 'Press and release',
            sliders: [
                ['press.depth', 'Dent depth (px)', 0, 24, 0.5],
                ['press.radius', 'Dent size', 0.3, 1.6, 0.01],
                ['press.sink', 'Sink speed', 10, 400, 5],
                ['press.stick', 'Sticky moment (s)', 0, 0.4, 0.01],
                ['press.rebound', 'Rebound stiffness', 20, 500, 5],
                [
                    'press.reboundDamping',
                    'Rebound damping (ζ)',
                    0.05,
                    1.2,
                    0.01,
                ],
                ['press.squash', 'Squash', 0, 0.6, 0.01],
                ['press.bulge', 'Side bulge (px)', 0, 16, 0.5],
                ['press.wave', 'Release waves', 0, 800, 10],
            ],
        },
        {
            title: 'Jelly body',
            sliders: [
                ['physics.mass', 'Mass', 0.2, 5, 0.05],
                ['physics.stiffness', 'Stiffness', 20, 1500, 5],
                ['physics.damping', 'Damping', 0, 80, 0.5],
                ['physics.incompressibility', 'Incompressibility', 0, 1, 0.01],
                ['physics.rimStiffness', 'Skin stiffness', 20, 3000, 10],
                ['physics.rimTension', 'Skin tension', 0, 4000, 10],
                ['physics.rimDamping', 'Skin damping', 0, 60, 0.5],
                ['physics.contentFirmness', 'Panel firmness (×)', 1, 6, 0.1],
            ],
        },
        {
            title: 'Drag',
            sliders: [
                ['drag.threshold', 'Start after (px)', 1, 30, 1],
                ['drag.stretch', 'Stretch', 0, 0.001, 0.00001],
                ['drag.tail', 'Tail', 0, 30, 0.5],
            ],
        },
        {
            title: 'Ripples',
            sliders: [
                ['ripple.speed', 'Speed (px/s)', 20, 600, 5],
                ['ripple.wavelength', 'Wavelength (px)', 4, 60, 1],
                ['ripple.decay', 'Decay (1/s)', 0.2, 8, 0.1],
                ['ripple.width', 'Packet width (px)', 4, 120, 1],
                ['ripple.amplitude', 'Amplitude', 0, 4, 0.05],
            ],
        },
        {
            title: 'Material',
            sliders: [
                ['material.ior', 'Index of refraction', 1, 2, 0.01],
                ['material.refraction', 'Refraction (px)', 0, 80, 1],
                ['material.dispersion', 'Dispersion', 0, 0.6, 0.01],
                ['material.thickness', 'Thickness (px)', 4, 60, 1],
                ['material.bevel', 'Bevel (px)', 4, 60, 1],
                ['material.frost', 'Blur behind buttons', 0, 1, 0.01],
                ['material.panelFrost', 'Blur behind panels', 0, 1, 0.01],
                ['material.tint', 'Tint', 0, 1, 0.01],
                ['material.fresnel', 'Fresnel F0', 0, 0.3, 0.005],
                ['material.rim', 'Rim light', 0, 2, 0.01],
                ['material.spectral', 'Rainbow edge', 0, 2, 0.01],
            ],
        },
        {
            title: `Light (${mode})`,
            sliders: [
                [`${l}.keyAngle`, 'Key angle (°)', -180, 180, 1],
                [`${l}.keyElevation`, 'Key elevation (°)', 5, 90, 1],
                [`${l}.keyIntensity`, 'Key intensity', 0, 2, 0.01],
                [`${l}.shininess`, 'Shininess', 2, 300, 1],
                [`${l}.pointerLight`, 'Cursor light', 0, 2, 0.01],
                [`${l}.pointerHeight`, 'Cursor height (px)', 10, 400, 1],
                [`${l}.caustics`, 'Caustics', 0, 2, 0.01],
                [`${l}.shadow`, 'Contact shadow', 0, 1, 0.01],
                [`${l}.spill`, 'Light spill', 0, 2, 0.01],
            ],
        },
        {
            title: 'Liquid and light-up',
            sliders: [
                ['interaction.hoverExcitation', 'Hover light-up', 0, 1, 0.01],
                ['interaction.pressExcitation', 'Press light-up', 0, 1, 0.01],
                ['liquid.fill', 'Fill level', 0, 0.9, 0.01],
                ['liquid.gravity', 'Gravity', 1, 30, 0.5],
                ['liquid.viscosity', 'Viscosity', 0, 10, 0.1],
                ['liquid.attraction', 'Gathers under finger', 0, 60, 0.5],
                ['liquid.absorption', 'Absorption', 0, 6, 0.05],
                ['liquid.glow', 'Glow', 0, 2, 0.01],
                ['liquid.pressTint', 'Press tint', 0, 1, 0.01],
            ],
        },
        {
            title: 'Backdrop',
            sliders: [
                ['backdrop.drift', 'Silk drift', 0, 0.3, 0.005],
                ['backdrop.pointerReact', 'Cursor reaction', 0, 2, 0.01],
                ['backdrop.silkContrast', 'Silk contrast', 0, 2, 0.01],
            ],
        },
    ];
}

function read(theme: GlassTheme, path: string): number {
    let node: unknown = theme;

    for (const key of path.split('.')) {
        node = (node as Record<string, unknown>)[key];
    }

    return node as number;
}

const CHIP =
    'rounded-full border border-white/20 bg-black/55 px-4 py-2 text-sm text-white backdrop-blur-md hover:bg-black/70';

/**
 * Tuning for the jelly theme. The three tunes are ready-made feels; pick
 * one and press the jelly. "Advanced" opens every token as a slider, and
 * "Copy values" puts the full theme JSON on the clipboard so an approved
 * setting can be pasted into tokens.ts.
 */
export function TuningPanel() {
    const theme = useGlassTheme();
    const [advanced, setAdvanced] = useState(false);
    const [copied, setCopied] = useState(false);
    const palette = theme.palette[theme.mode];

    const copy = () => {
        navigator.clipboard
            ?.writeText(JSON.stringify(theme, null, 4))
            .then(() => {
                setCopied(true);
                window.setTimeout(() => setCopied(false), 1500);
            });
    };

    return (
        <div
            data-no-scroll
            className="fixed top-4 right-4 z-50 flex max-h-[calc(100dvh-2rem)] flex-col items-end gap-2 font-sans"
        >
            <div className="flex flex-wrap justify-end gap-2">
                <div
                    role="radiogroup"
                    aria-label="Jelly tune"
                    className="flex rounded-full border border-white/20 bg-black/55 p-1 text-sm text-white backdrop-blur-md"
                >
                    {(Object.keys(TUNES) as TuneName[]).map((name) => (
                        <button
                            key={name}
                            type="button"
                            role="radio"
                            aria-checked={theme.tune === name}
                            title={TUNES[name].description}
                            onClick={() => glassTheme.applyTune(name)}
                            className={`rounded-full px-3 py-1 ${theme.tune === name ? 'bg-white text-black' : 'hover:bg-white/15'}`}
                        >
                            {TUNES[name].title}
                        </button>
                    ))}
                </div>
                <button
                    type="button"
                    onClick={() =>
                        glassTheme.setMode(
                            theme.mode === 'light' ? 'dark' : 'light',
                        )
                    }
                    className={CHIP}
                >
                    {theme.mode === 'light' ? 'Dark mode' : 'Light mode'}
                </button>
                <button
                    type="button"
                    aria-expanded={advanced}
                    onClick={() => setAdvanced(!advanced)}
                    className={CHIP}
                >
                    {advanced ? 'Close advanced' : 'Advanced'}
                </button>
            </div>

            {advanced && (
                <div className="w-80 overflow-y-auto overscroll-contain rounded-2xl border border-white/15 bg-zinc-950/85 p-4 text-xs text-zinc-200 shadow-2xl backdrop-blur-xl">
                    <p className="mb-3 text-zinc-400">
                        Tune:{' '}
                        {theme.tune === 'custom'
                            ? 'custom (edited)'
                            : TUNES[theme.tune].title}
                    </p>
                    <div className="mb-3 flex gap-2">
                        <button
                            type="button"
                            onClick={copy}
                            className="flex-1 rounded-lg bg-white/10 px-3 py-2 hover:bg-white/20"
                        >
                            {copied ? 'Copied ✓' : 'Copy values'}
                        </button>
                        <button
                            type="button"
                            onClick={() => glassTheme.reset()}
                            className="rounded-lg bg-white/10 px-3 py-2 hover:bg-white/20"
                        >
                            Reset
                        </button>
                    </div>

                    {groups(theme.mode).map((group) => (
                        <fieldset key={group.title} className="mb-4">
                            <legend className="mb-2 text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">
                                {group.title}
                            </legend>
                            {group.sliders.map(
                                ([path, label, min, max, step]) => {
                                    const value = read(theme, path);

                                    return (
                                        <label
                                            key={path}
                                            className="mb-1.5 block"
                                        >
                                            <span className="flex justify-between">
                                                <span>{label}</span>
                                                <span className="text-zinc-400 tabular-nums">
                                                    {value}
                                                </span>
                                            </span>
                                            <input
                                                type="range"
                                                min={min}
                                                max={max}
                                                step={step}
                                                value={value}
                                                onChange={(e) =>
                                                    glassTheme.set(
                                                        path,
                                                        Number(e.target.value),
                                                    )
                                                }
                                                className="w-full accent-sky-400"
                                            />
                                        </label>
                                    );
                                },
                            )}
                        </fieldset>
                    ))}

                    <fieldset className="mb-2">
                        <legend className="mb-2 text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">
                            Colours ({theme.mode}) — placeholders
                        </legend>
                        {(
                            [
                                ['ink', 'Ink'],
                                ['inkActive', 'Ink (active)'],
                                ['canvasTop', 'Canvas top'],
                                ['canvasBottom', 'Canvas bottom'],
                                ['caustic', 'Caustic'],
                            ] as const
                        ).map(([key, label]) => (
                            <label
                                key={key}
                                className="mb-1.5 flex items-center justify-between"
                            >
                                <span>{label}</span>
                                <input
                                    type="color"
                                    value={palette[key]}
                                    onChange={(e) =>
                                        glassTheme.set(
                                            `palette.${theme.mode}.${key}`,
                                            e.target.value,
                                        )
                                    }
                                />
                            </label>
                        ))}
                        {palette.liquid.map((color, i) => (
                            <label
                                key={i}
                                className="mb-1.5 flex items-center justify-between"
                            >
                                <span>Liquid {i + 1}</span>
                                <input
                                    type="color"
                                    value={color}
                                    onChange={(e) =>
                                        glassTheme.set(
                                            `palette.${theme.mode}.liquid.${i}`,
                                            e.target.value,
                                        )
                                    }
                                />
                            </label>
                        ))}
                    </fieldset>
                </div>
            )}
        </div>
    );
}
