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
    /** Accent colours for UI art (the story's drawings). The glass has none. */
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
    /** How strongly the rim mirrors what's around the body (edge reflection). */
    reflect: number;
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
    /**
     * How much the jelly's skin lags when the body speeds up or slows down:
     * force on the outline per px/s² of acceleration. The leading side
     * dents, the trailing side bulges, and the skin wobbles back.
     */
    jiggle: number;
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
    /** Light-up while hovered, 0–1. */
    hoverExcitation: number;
    /** Light-up while pressed, 0–1. */
    pressExcitation: number;
    /** Hover: height of the soft wave a touching cursor starts (1 = a click's release). */
    hoverRipple: number;
    /** Hover: push on the outline, px/s (a mild nudge). */
    hoverKick: number;
    /** Click: height of the wave a hard press starts. */
    clickRipple: number;
    /** Click: push on the outline, px/s (a hard shove). */
    clickKick: number;
    /** How much each event differs from the last (0 = identical, 1 = very). */
    randomness: number;
}

export interface Backdrop {
    /** Speed of the curtain's wind (0 = still air). */
    drift: number;
    /** How much the cursor pushes the curtain (a gentle breeze). */
    pointerReact: number;
    /** Contrast of the curtain's folds. */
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
    physics: Physics;
    press: Press;
    drag: Drag;
    ripple: Ripple;
    interaction: Interaction;
    backdrop: Backdrop;
    typography: Typography;
}

/* ------------------------------------------------------------------ */
/* The jelly: one material, tuned from the reference clips             */
/* ------------------------------------------------------------------ */

type JellyValues = Pick<GlassTheme, 'physics' | 'press' | 'ripple'>;

/**
 * The only feel the theme has (the former "Bouncy" tune, retuned): a quick
 * squash, a tall springy rebound and lots of wobble. Not water: jelly keeps
 * its shape and shivers.
 */
export const JELLY: JellyValues = {
    physics: {
        mass: 1,
        stiffness: 380,
        damping: 5.5,
        incompressibility: 1,
        rimStiffness: 300,
        rimTension: 1300,
        rimDamping: 2.2,
        contentFirmness: 2.6,
    },
    press: {
        depth: 8,
        radius: 1,
        sink: 150,
        stick: 0.04,
        rebound: 250,
        reboundDamping: 0.16,
        squash: 0.12,
        bulge: 6,
        wave: 380,
    },
    ripple: {
        speed: 190,
        wavelength: 15,
        decay: 2.2,
        width: 26,
        amplitude: 1.1,
    },
};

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
            tint: '#f2f2f4',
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
            tint: '#e6e6ec',
        },
    },
    material: {
        ior: 1.42,
        refraction: 26,
        dispersion: 0.09,
        thickness: 22,
        bevel: 26,
        frost: 0.25,
        panelFrost: 0.85,
        tint: 0.03,
        fresnel: 0.04,
        rim: 0.55,
        reflect: 0.6,
        spectral: 0.16,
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
    ...JELLY,
    drag: {
        threshold: 6,
        jiggle: 0.1,
    },
    interaction: {
        hoverExcitation: 0.6,
        pressExcitation: 1,
        hoverRipple: 0.45,
        hoverKick: 70,
        clickRipple: 1.5,
        clickKick: 420,
        randomness: 0.35,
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
