/**
 * Jelly glass theme tokens: the single source of truth for colour, material,
 * light, physics and interaction. The renderer and the physics read these
 * live every frame, so the tuning panel changes the scene instantly.
 *
 * Units:
 * - lengths are CSS px, times are seconds, angles are degrees
 * - physics uses a nominal mass unit; stiffness is force per px of
 *   displacement per unit mass and damping is force per (px/s). The tuning
 *   panel shows the derived natural frequency (Hz) and damping ratio (ζ).
 *
 * Colours are PLACEHOLDERS until the new (purplish) brand guide arrives.
 * See docs/frontend-redesign/theme/tokens.md for every token's meaning.
 */

export type GlassMode = 'light' | 'dark';

export interface Palette {
    canvasTop: string;
    canvasBottom: string;
    silk: string;
    silkShade: string;
    ink: string;
    inkActive: string;
    inkMuted: string;
    liquid: [string, string, string];
    envTop: string;
    envBottom: string;
    keyLight: string;
    caustic: string;
    shadow: string;
    tint: string;
}

export interface Material {
    /** Index of refraction of the jelly. Water ≈ 1.33, glass ≈ 1.5. */
    ior: number;
    /** How far the surface bends what's behind it, in px at full tilt. */
    refraction: number;
    /** Spread between red and blue refraction (0 = none). Makes rainbow fringes. */
    dispersion: number;
    /** Body thickness in px; scales the bevel's optical power. */
    thickness: number;
    /** Width of the rounded bevel in px; most bending happens here. */
    bevel: number;
    /** Blur of what's behind small objects (buttons), 0 = clear, 1 = strongest. */
    frost: number;
    /** Blur of what's behind panels that carry content, 0–1. */
    panelFrost: number;
    /** How strongly the jelly is tinted by the palette tint. */
    tint: number;
    /** Reflectance at normal incidence (Fresnel F0). */
    fresnel: number;
    /** Strength of the thin bright edge line. */
    rim: number;
    /** Strength of the rainbow edge (light dispersed by the rim). */
    spectral: number;
}

export interface Lighting {
    /** Direction the key light comes FROM, degrees clockwise from up. */
    keyAngle: number;
    /** Key light elevation above the surface, degrees (90 = overhead). */
    keyElevation: number;
    keyIntensity: number;
    /** Specular exponent; higher = tighter, glossier highlights. */
    shininess: number;
    /** Cursor acts as a small light hovering over the glass. */
    pointerLight: number;
    /** Height of the cursor light above the surface, px. */
    pointerHeight: number;
    /** Caustic light focused onto surfaces below a body. */
    caustics: number;
    /** Contact shadow under a body. */
    shadow: number;
    /** Coloured light a lit body spills onto its surroundings. */
    spill: number;
}

/** The jelly body: how it follows the layout and how its outline wobbles. */
export interface Physics {
    /** Nominal mass of the body. Heavier = slower, more momentum. */
    mass: number;
    /** Spring pulling position/size back to the layout target. */
    stiffness: number;
    /** Energy loss on position/size motion. */
    damping: number;
    /** Resistance to changing volume (area). 1 = incompressible. */
    incompressibility: number;
    /** Skin: spring pulling each rim point back to the rest outline. */
    rimStiffness: number;
    /** Skin tension: couples neighbouring rim points so bulges travel. */
    rimTension: number;
    rimDamping: number;
    /** Panels carrying content are this many times stiffer (and better damped). */
    contentFirmness: number;
}

/** Press and hold: the finger sinking into the jelly, then letting go. */
export interface Press {
    /** Deepest dent while held, px. */
    depth: number;
    /** Dent radius, as a fraction of the body's shorter side. */
    radius: number;
    /** How fast the jelly gives way under the finger (spring stiffness). */
    sink: number;
    /** Sticky moment after release before the jelly lets go, s. */
    stick: number;
    /** Stiffness of the rebound after release. */
    rebound: number;
    /** Damping ratio of the rebound: lower = it springs up taller, more wobbles. */
    reboundDamping: number;
    /** Squash at full dent: the body gets this much wider (log of width/height). */
    squash: number;
    /** Sides bulge outward at full dent, px (the displaced jelly). */
    bulge: number;
    /** Waves sent around the outline on release (the air-bubble wobble). */
    wave: number;
}

/** Holding and dragging a body. */
export interface Drag {
    /** Distance the pointer must move before a press becomes a drag, px. */
    threshold: number;
    /** How much the body stretches along its motion, per px/s. */
    stretch: number;
    /** How far the trailing edge lags (skin tail), px per 1000 px/s. */
    tail: number;
}

export interface Liquid {
    /** Resting liquid level, fraction of body height (0–1). */
    fill: number;
    /** Effective gravity of the liquid; sets slosh wave speed. */
    gravity: number;
    /** Viscosity: how quickly sloshing settles. */
    viscosity: number;
    /** How strongly the liquid gathers toward a pressing finger. */
    attraction: number;
    /** How much the liquid lags when the body accelerates. */
    inertia: number;
    /** Light absorbed per unit depth (Beer–Lambert). */
    absorption: number;
    /** Light scattered/emitted by excited liquid. */
    glow: number;
    /** Tint of the whole body at full excitation (a struck body lights up). */
    pressTint: number;
}

export interface Ripple {
    /** Wave speed across the surface, px/s. */
    speed: number;
    /** Distance between ripple crests, px. */
    wavelength: number;
    /** Amplitude decay rate, 1/s (viscous damping). */
    decay: number;
    /** Width of the travelling wave packet, px. */
    width: number;
    /** Initial height of a ripple from a release. */
    amplitude: number;
}

export interface Interaction {
    /** Light-up while hovered, 0–1. Hover is light only: nothing moves. */
    hoverExcitation: number;
    /** Light-up while pressed, 0–1. */
    pressExcitation: number;
    /** Liquid pulse at the press point. */
    pressDrop: number;
    /** Decay of the press glow, 1/s. */
    glowDecay: number;
}

export interface Backdrop {
    /** Speed of the silk drift (0 = still). */
    drift: number;
    /** How much the silk and its light follow the cursor. */
    pointerReact: number;
    /** Contrast of the silk folds. */
    silkContrast: number;
}

export interface Typography {
    /** CSS font-family stack. SF Pro on Apple devices, Inter elsewhere. */
    family: string;
    labelSize: number;
    labelWeight: number;
    labelWeightActive: number;
    /** Letter spacing in em. */
    labelTracking: number;
}

export interface GlassTheme {
    mode: GlassMode;
    /** Name of the tune last applied (see TUNES); 'custom' after slider edits. */
    tune: TuneName | 'custom';
    palette: Record<GlassMode, Palette>;
    material: Material;
    lighting: Record<GlassMode, Lighting>;
    physics: Physics;
    press: Press;
    drag: Drag;
    liquid: Liquid;
    ripple: Ripple;
    interaction: Interaction;
    backdrop: Backdrop;
    typography: Typography;
}

/* ------------------------------------------------------------------ */
/* Tunes: ready-made feels, chosen from the reference clips            */
/* ------------------------------------------------------------------ */

export type TuneName = 'soft' | 'bouncy' | 'thick';

type TuneValues = Pick<GlassTheme, 'physics' | 'press' | 'ripple'>;

export const TUNES: Record<
    TuneName,
    { title: string; description: string; values: TuneValues }
> = {
    // The squishy jelly buttons: the finger sinks deep, the sides swell,
    // a soft sticky lift, one tall rebound, then it settles.
    soft: {
        title: 'Soft',
        description: 'Deep, squishy press; one soft rebound',
        values: {
            physics: {
                mass: 1,
                stiffness: 300,
                damping: 7,
                incompressibility: 1,
                rimStiffness: 300,
                rimTension: 1100,
                rimDamping: 4,
                contentFirmness: 2.4,
            },
            press: {
                depth: 9,
                radius: 0.9,
                sink: 70,
                stick: 0.09,
                rebound: 150,
                reboundDamping: 0.26,
                squash: 0.22,
                bulge: 5,
                wave: 220,
            },
            ripple: {
                speed: 150,
                wavelength: 16,
                decay: 2,
                width: 28,
                amplitude: 1,
            },
        },
    },
    // The "Jelly Inside" button: a quick squash wide-and-flat, then it
    // springs up taller and wobbles a few times.
    bouncy: {
        title: 'Bouncy',
        description: 'Quick squash, tall springy rebound, lots of wobble',
        values: {
            physics: {
                mass: 1,
                stiffness: 380,
                damping: 5,
                incompressibility: 1,
                rimStiffness: 420,
                rimTension: 1500,
                rimDamping: 2.6,
                contentFirmness: 2.6,
            },
            press: {
                depth: 7,
                radius: 1,
                sink: 160,
                stick: 0.03,
                rebound: 260,
                reboundDamping: 0.16,
                squash: 0.3,
                bulge: 6,
                wave: 320,
            },
            ripple: {
                speed: 200,
                wavelength: 14,
                decay: 2.4,
                width: 24,
                amplitude: 1.1,
            },
        },
    },
    // Thick, heavy jelly: slow to give, sticky on release, barely
    // overshoots; the waves roll slowly around the outline.
    thick: {
        title: 'Thick',
        description: 'Heavy and slow; sticky release, gentle settle',
        values: {
            physics: {
                mass: 1.6,
                stiffness: 260,
                damping: 14,
                incompressibility: 1,
                rimStiffness: 260,
                rimTension: 800,
                rimDamping: 6,
                contentFirmness: 2.2,
            },
            press: {
                depth: 11,
                radius: 0.85,
                sink: 40,
                stick: 0.16,
                rebound: 90,
                reboundDamping: 0.42,
                squash: 0.18,
                bulge: 4,
                wave: 160,
            },
            ripple: {
                speed: 110,
                wavelength: 18,
                decay: 1.6,
                width: 34,
                amplitude: 0.8,
            },
        },
    },
};

export const DEFAULT_TUNE: TuneName = 'soft';

export const DEFAULT_THEME: GlassTheme = {
    mode: 'light',
    tune: DEFAULT_TUNE,
    palette: {
        light: {
            canvasTop: '#f2f3f8',
            canvasBottom: '#d8dbe6',
            silk: '#ffffff',
            silkShade: '#c9cddb',
            ink: '#3a4256',
            inkActive: '#16265e',
            inkMuted: '#6b7286',
            liquid: ['#5fd4ff', '#3d6bff', '#a070ff'],
            envTop: '#ffffff',
            envBottom: '#c4c8d6',
            keyLight: '#ffffff',
            caustic: '#fff8ee',
            shadow: '#5a6075',
            tint: '#eef0ff',
        },
        dark: {
            canvasTop: '#181a22',
            canvasBottom: '#07080b',
            silk: '#9aa8d8',
            silkShade: '#020305',
            ink: '#eef1f8',
            inkActive: '#ffffff',
            inkMuted: '#a3a9bb',
            liquid: ['#45c8ff', '#4f6dff', '#b07bff'],
            envTop: '#5a6074',
            envBottom: '#0b0c10',
            keyLight: '#dfe6ff',
            caustic: '#cfd9ff',
            shadow: '#000000',
            tint: '#dde3ff',
        },
    },
    material: {
        ior: 1.42,
        refraction: 26,
        dispersion: 0.16,
        thickness: 22,
        bevel: 26,
        frost: 0.25,
        panelFrost: 0.85,
        tint: 0.03,
        fresnel: 0.04,
        rim: 0.55,
        spectral: 0.4,
    },
    lighting: {
        light: {
            keyAngle: -35,
            keyElevation: 55,
            keyIntensity: 0.4,
            shininess: 140,
            pointerLight: 0.35,
            pointerHeight: 90,
            caustics: 0.55,
            shadow: 0.18,
            spill: 0.35,
        },
        dark: {
            keyAngle: -35,
            keyElevation: 40,
            keyIntensity: 0.4,
            shininess: 90,
            pointerLight: 0.6,
            pointerHeight: 90,
            caustics: 0.4,
            shadow: 0.5,
            spill: 0.6,
        },
    },
    ...TUNES[DEFAULT_TUNE].values,
    drag: {
        threshold: 6,
        stretch: 0.00018,
        tail: 7,
    },
    liquid: {
        fill: 0.4,
        gravity: 9,
        viscosity: 1.6,
        attraction: 14,
        inertia: 0.0025,
        absorption: 1.6,
        glow: 0.55,
        pressTint: 0.45,
    },
    interaction: {
        hoverExcitation: 0.6,
        pressExcitation: 1,
        pressDrop: 0.14,
        glowDecay: 2.4,
    },
    backdrop: {
        drift: 0.05,
        pointerReact: 0.5,
        silkContrast: 1,
    },
    typography: {
        family: '"SF Pro Display", "SF Pro Text", -apple-system, BlinkMacSystemFont, "Inter Variable", Inter, system-ui, sans-serif',
        labelSize: 21,
        labelWeight: 500,
        labelWeightActive: 650,
        labelTracking: 0.03,
    },
};

/* ------------------------------------------------------------------ */
/* Live store                                                          */
/* ------------------------------------------------------------------ */

type Listener = () => void;

export interface ThemeStore {
    /** The current theme. Replaced (never mutated) on change; read it every frame. */
    get: () => GlassTheme;
    /** Set a value by dot path, e.g. `material.ior` or `lighting.light.shininess`. */
    set: (path: string, value: number | string) => void;
    setMode: (mode: GlassMode) => void;
    /** Apply one of the ready-made tunes. */
    applyTune: (name: TuneName) => void;
    reset: () => void;
    subscribe: (listener: Listener) => () => void;
}

function clone<T>(value: T): T {
    return JSON.parse(JSON.stringify(value)) as T;
}

export function createThemeStore(initial: GlassTheme): ThemeStore {
    let theme = clone(initial);
    const listeners = new Set<Listener>();

    const emit = () => {
        listeners.forEach((listener) => listener());
    };

    return {
        get: () => theme,
        // Every change produces a new theme object: React (and the React
        // Compiler's memoisation) only notices new references.
        set: (path, value) => {
            const keys = path.split('.');
            theme = clone(theme);
            let node = theme as unknown as Record<string, unknown>;

            for (const key of keys.slice(0, -1)) {
                node = node[key] as Record<string, unknown>;
            }

            node[keys[keys.length - 1]] = value;

            if (keys[0] !== 'palette') {
                theme.tune = 'custom';
            }

            emit();
        },
        setMode: (mode) => {
            theme = { ...theme, mode };
            emit();
        },
        applyTune: (name) => {
            theme = {
                ...clone(theme),
                ...clone(TUNES[name].values),
                tune: name,
            };
            emit();
        },
        reset: () => {
            const mode = theme.mode;
            theme = clone(initial);
            theme.mode = mode;
            emit();
        },
        subscribe: (listener) => {
            listeners.add(listener);

            return () => listeners.delete(listener);
        },
    };
}

/** The Design Lab's shared theme. Tuning persists while you move between demos. */
export const glassTheme = createThemeStore(DEFAULT_THEME);
