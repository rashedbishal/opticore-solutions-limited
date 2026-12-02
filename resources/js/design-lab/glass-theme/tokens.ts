/**
 * Glass theme tokens: the single source of truth for colour, material,
 * light, physics and interaction. The renderer and the physics read these
 * live every frame, so the tuning panel changes the scene instantly.
 *
 * Units:
 * - lengths are CSS px, times are seconds, angles are degrees
 * - physics uses a nominal mass unit; stiffness is N/m-like (force per px of
 *   displacement per unit mass) and damping is N·s/m-like. The tuning panel
 *   shows the derived natural frequency (Hz) and damping ratio (ζ) for each.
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
    /** Index of refraction of the glass skin. Water ≈ 1.33, glass ≈ 1.5. */
    ior: number;
    /** How far the surface bends what's behind it, in px at full tilt. */
    refraction: number;
    /** Spread between red and blue refraction (0 = none). Makes rainbow fringes. */
    dispersion: number;
    /** Glass body thickness in px; scales the bevel's optical power. */
    thickness: number;
    /** Width of the rounded bevel in px; most bending happens here. */
    bevel: number;
    /** Frost (blur) of what's seen through the glass, in mip levels. */
    frost: number;
    /** How strongly the glass is tinted by the palette tint. */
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

export interface PhysicsPreset {
    /** Nominal mass of the body. Heavier = slower, more momentum. */
    mass: number;
    /** Spring pulling position/size back to the layout target. */
    stiffness: number;
    /** Energy loss on position/size motion. */
    damping: number;
    /** Resistance to changing volume (area). High = incompressible water. */
    incompressibility: number;
    /** Skin: spring pulling each rim point back to the rest outline. */
    rimStiffness: number;
    /** Skin tension: couples neighbouring rim points so bulges travel. */
    rimTension: number;
    rimDamping: number;
}

export interface Liquid {
    /** Resting liquid level, fraction of body height (0–1). */
    fill: number;
    /** Effective gravity of the liquid; sets slosh wave speed. */
    gravity: number;
    /** Viscosity: how quickly sloshing settles. */
    viscosity: number;
    /** How strongly the liquid gathers toward the cursor. */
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
    /** Initial height of a ripple from a press. */
    amplitude: number;
}

export interface Interaction {
    /** Body size multiplier while hovered. */
    hoverScale: number;
    /** Extra size multiplier while pressed. */
    pressScale: number;
    /** Liquid excitation (light-up) while hovered, 0–1. */
    hoverExcitation: number;
    /** Liquid excitation at press, 0–1. */
    pressExcitation: number;
    /** Outward bulge of the skin toward the cursor while hovered, px. */
    hoverBulge: number;
    /** Inward kick of the skin at the press point. */
    pressImpulse: number;
    /** Liquid drop added at the press point. */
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
    palette: Record<GlassMode, Palette>;
    material: Material;
    lighting: Record<GlassMode, Lighting>;
    physics: Record<PresetName, PhysicsPreset>;
    liquid: Liquid;
    ripple: Ripple;
    interaction: Interaction;
    backdrop: Backdrop;
    typography: Typography;
}

export type PresetName = 'water' | 'jelly' | 'firm';

export const DEFAULT_THEME: GlassTheme = {
    mode: 'light',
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
        frost: 0.6,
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
            pointerLight: 0.3,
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
    physics: {
        // A water-filled rubber packet: soft, heavy, incompressible, wobbly.
        water: {
            mass: 1,
            stiffness: 170,
            damping: 10,
            incompressibility: 1,
            rimStiffness: 260,
            rimTension: 900,
            rimDamping: 6,
        },
        // Jelly: springier and bouncier, keeps wobbling longer.
        jelly: {
            mass: 1,
            stiffness: 240,
            damping: 6,
            incompressibility: 0.9,
            rimStiffness: 380,
            rimTension: 1400,
            rimDamping: 3.5,
        },
        // Firm glass: barely deforms, settles quickly.
        firm: {
            mass: 1,
            stiffness: 420,
            damping: 34,
            incompressibility: 0.6,
            rimStiffness: 1400,
            rimTension: 600,
            rimDamping: 30,
        },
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
    ripple: {
        speed: 170,
        wavelength: 15,
        decay: 2.2,
        width: 26,
        amplitude: 1,
    },
    interaction: {
        hoverScale: 1.2,
        pressScale: 1.08,
        hoverExcitation: 0.6,
        pressExcitation: 1,
        hoverBulge: 5,
        pressImpulse: 260,
        pressDrop: 0.18,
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
            emit();
        },
        setMode: (mode) => {
            theme = { ...theme, mode };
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
