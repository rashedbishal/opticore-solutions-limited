import type { GlassMode, GlassTheme, PresetName } from '../tokens';
import { useState } from 'react';
import { glassTheme } from '../tokens';
import { useGlassTheme } from './GlassStage';

type Slider = [
    path: string,
    label: string,
    min: number,
    max: number,
    step: number,
];

const PRESETS: PresetName[] = ['water', 'jelly', 'firm'];

function groups(
    mode: GlassMode,
    preset: PresetName,
): { title: string; sliders: Slider[] }[] {
    const l = `lighting.${mode}`;
    const p = `physics.${preset}`;

    return [
        {
            title: 'Material',
            sliders: [
                ['material.ior', 'Index of refraction', 1, 2, 0.01],
                ['material.refraction', 'Refraction (px)', 0, 80, 1],
                ['material.dispersion', 'Dispersion', 0, 0.6, 0.01],
                ['material.thickness', 'Thickness (px)', 4, 60, 1],
                ['material.bevel', 'Bevel (px)', 4, 60, 1],
                ['material.frost', 'Frost (mip)', 0, 5, 0.1],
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
            title: `Body physics (${preset})`,
            sliders: [
                [`${p}.mass`, 'Mass', 0.2, 5, 0.05],
                [`${p}.stiffness`, 'Stiffness', 20, 1500, 5],
                [`${p}.damping`, 'Damping', 0, 80, 0.5],
                [`${p}.incompressibility`, 'Incompressibility', 0, 1, 0.01],
                [`${p}.rimStiffness`, 'Skin stiffness', 20, 3000, 10],
                [`${p}.rimTension`, 'Skin tension', 0, 4000, 10],
                [`${p}.rimDamping`, 'Skin damping', 0, 60, 0.5],
            ],
        },
        {
            title: 'Liquid',
            sliders: [
                ['liquid.fill', 'Fill level', 0, 0.9, 0.01],
                ['liquid.gravity', 'Gravity', 1, 30, 0.5],
                ['liquid.viscosity', 'Viscosity', 0, 10, 0.1],
                ['liquid.attraction', 'Cursor attraction', 0, 60, 0.5],
                ['liquid.inertia', 'Inertia', 0, 0.02, 0.0005],
                ['liquid.absorption', 'Absorption', 0, 6, 0.05],
                ['liquid.glow', 'Glow', 0, 2, 0.01],
                ['liquid.pressTint', 'Press tint', 0, 1, 0.01],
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
            title: 'Interaction',
            sliders: [
                ['interaction.hoverScale', 'Hover scale', 1, 1.6, 0.01],
                ['interaction.pressScale', 'Press scale', 0.8, 1.3, 0.01],
                ['interaction.hoverExcitation', 'Hover light-up', 0, 1, 0.01],
                ['interaction.pressExcitation', 'Press light-up', 0, 1, 0.01],
                ['interaction.hoverBulge', 'Hover bulge (px)', 0, 20, 0.5],
                ['interaction.pressImpulse', 'Press impulse', 0, 1200, 10],
                ['interaction.pressDrop', 'Press liquid drop', 0, 0.6, 0.01],
                ['interaction.glowDecay', 'Glow decay (1/s)', 0.2, 10, 0.1],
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

/**
 * Live tuning for the glass theme. Every slider writes a token; the renderer
 * picks it up next frame. "Copy values" puts the full theme JSON on the
 * clipboard so an approved setting can be pasted into tokens.ts.
 */
export function TuningPanel() {
    const theme = useGlassTheme();
    const [open, setOpen] = useState(false);
    const [preset, setPreset] = useState<PresetName>('water');
    const [copied, setCopied] = useState(false);
    const palette = theme.palette[theme.mode];
    const physics = theme.physics[preset];
    const frequency =
        Math.sqrt(physics.stiffness / physics.mass) / (2 * Math.PI);
    const zeta =
        physics.damping / (2 * Math.sqrt(physics.stiffness * physics.mass));

    const copy = () => {
        navigator.clipboard
            ?.writeText(JSON.stringify(theme, null, 4))
            .then(() => {
                setCopied(true);
                window.setTimeout(() => setCopied(false), 1500);
            });
    };

    return (
        <div className="fixed top-4 right-4 z-50 flex max-h-[calc(100dvh-2rem)] flex-col items-end gap-2 font-sans">
            <div className="flex gap-2">
                <button
                    type="button"
                    onClick={() =>
                        glassTheme.setMode(
                            theme.mode === 'light' ? 'dark' : 'light',
                        )
                    }
                    className="rounded-full border border-white/20 bg-black/55 px-4 py-2 text-sm text-white backdrop-blur-md hover:bg-black/70"
                >
                    {theme.mode === 'light' ? 'Dark mode' : 'Light mode'}
                </button>
                <button
                    type="button"
                    aria-expanded={open}
                    onClick={() => setOpen(!open)}
                    className="rounded-full border border-white/20 bg-black/55 px-4 py-2 text-sm text-white backdrop-blur-md hover:bg-black/70"
                >
                    {open ? 'Close tuning' : 'Tune'}
                </button>
            </div>

            {open && (
                <div className="w-80 overflow-y-auto rounded-2xl border border-white/15 bg-zinc-950/85 p-4 text-xs text-zinc-200 shadow-2xl backdrop-blur-xl">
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

                    <label className="mb-3 flex items-center justify-between gap-2">
                        <span className="text-zinc-400">
                            Physics preset to tune
                        </span>
                        <select
                            value={preset}
                            onChange={(e) =>
                                setPreset(e.target.value as PresetName)
                            }
                            className="rounded bg-white/10 px-2 py-1"
                        >
                            {PRESETS.map((name) => (
                                <option
                                    key={name}
                                    value={name}
                                    className="bg-zinc-900"
                                >
                                    {name}
                                </option>
                            ))}
                        </select>
                    </label>
                    <p className="mb-3 text-zinc-500">
                        {preset}: natural frequency {frequency.toFixed(2)} Hz,
                        damping ratio ζ {zeta.toFixed(2)}
                        {zeta < 1 ? ' (wobbles)' : ' (no overshoot)'}
                    </p>

                    {groups(theme.mode, preset).map((group) => (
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
