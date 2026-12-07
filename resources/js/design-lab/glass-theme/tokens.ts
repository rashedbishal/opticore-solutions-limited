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
    ink: string;
    inkActive: string;
    inkMuted: string;
    /** Brand secondary: in dark mode, text lying over the tree video. */
    secondary: string;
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
    /** Strength of the bright edge arcs facing the light and opposite it. */
    rim: number;
    /** How strongly the rim mirrors what's around the body (edge reflection). */
    reflect: number;
    /** Darkness of the thin edge line where no light catches, 0–1. */
    edge: number;
    /** Strength of colour taken from beneath and nearby (0 = colourless). */
    pickup: number;
}

export interface Lighting {
    /** Direction the key light comes FROM, degrees clockwise from up. */
    keyAngle: number;
    /** How far that direction turns with the cursor and scroll, degrees. */
    swing: number;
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
    /** Strength of the white glow of a tap, on the body and below it. */
    spill: number;
}

/** The body: how it follows the layout. */
export interface Physics {
    /** Nominal mass of the body. Heavier = slower, more momentum. */
    mass: number;
    /** Spring pulling position/size back to the layout target. */
    stiffness: number;
    /** Energy loss on position/size motion. */
    damping: number;
    /** Resistance to changing volume (area). 1 = incompressible. */
    incompressibility: number;
    /** Panels carrying content are this many times stiffer (and better damped). */
    contentFirmness: number;
}

/** Holding and dragging a body. */
export interface Drag {
    /** Distance the pointer must move before a press becomes a drag, px. */
    threshold: number;
    /** Most it lengthens along its motion (0.25 = 1.25x, 0.75x across). */
    stretch: number;
    /** Speed at which it is stretched that much, px/s. */
    stretchSpeed: number;
}

/** Hover and tap: the object rising toward the viewer. */
export interface Interaction {
    /** Size while hovered. */
    hoverScale: number;
    /** Most a hover grows each side, px (keeps large panels in place). */
    hoverMax: number;
    /** Size at the top of a tap. */
    tapScale: number;
    /** Most a tap grows each side, px (keeps wide buttons in place). */
    tapMax: number;
    /** Shortest time a tap stays up, s (rise included). */
    tapHold: number;
    /** Gap at which liquid glass joins another with a neck, px. */
    mergeReach: number;
}

export interface Backdrop {
    /** The picture behind everything; dark mode recolours it. */
    image: string;
    /** How far the picture sways, px (0 = still). */
    sway: number;
    /** How far the cursor pushes the picture near it, px (0 = not at all). */
    bend: number;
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
    drag: Drag;
    interaction: Interaction;
    backdrop: Backdrop;
    typography: Typography;
}

/* ------------------------------------------------------------------ */
/* The body's springs                                                  */
/* ------------------------------------------------------------------ */

const PHYSICS: Physics = {
    mass: 1,
    stiffness: 380,
    damping: 40,
    incompressibility: 1,
    contentFirmness: 2.6,
};

export const DEFAULT_THEME: GlassTheme = {
    mode: 'light',
    palette: {
        light: {
            canvasTop: '#f2f3f8',
            canvasBottom: '#d8dbe6',
            ink: '#3a4256',
            inkActive: '#16265e',
            inkMuted: '#6b7286',
            secondary: '#092149',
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
            ink: '#eef1f8',
            inkActive: '#ffffff',
            inkMuted: '#a3a9bb',
            secondary: '#092149',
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
        frost: 0,
        panelFrost: 0.85,
        tint: 0.03,
        fresnel: 0.04,
        rim: 0.75,
        reflect: 0.35,
        edge: 0.36,
        pickup: 1,
    },
    lighting: {
        light: {
            keyAngle: -35,
            swing: 35,
            keyElevation: 55,
            keyIntensity: 0.07,
            shininess: 120,
            pointerLight: 0.35,
            pointerHeight: 90,
            caustics: 0.55,
            shadow: 0.16,
            spill: 0.6,
        },
        dark: {
            keyAngle: -35,
            swing: 35,
            keyElevation: 40,
            keyIntensity: 0.07,
            shininess: 90,
            pointerLight: 0.6,
            pointerHeight: 90,
            caustics: 0.4,
            shadow: 0.5,
            spill: 0.25,
        },
    },
    physics: PHYSICS,
    drag: {
        threshold: 6,
        stretch: 0.25,
        stretchSpeed: 2400,
    },
    interaction: {
        hoverScale: 1.04,
        hoverMax: 8,
        tapScale: 1.2,
        tapMax: 16,
        tapHold: 0.35,
        mergeReach: 14,
    },
    backdrop: {
        image: '/design-lab/backdrop.jpg',
        sway: 4,
        bend: 12,
    },
    typography: {
        family: '"SF Pro Display", "SF Pro Text", -apple-system, BlinkMacSystemFont, "Inter Variable", Inter, system-ui, sans-serif',
        labelSize: 17,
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
