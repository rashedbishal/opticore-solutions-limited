/**
 * UI state for the liquid-glass control. React owns this state; GSAP only
 * animates between the shapes that each state implies.
 */

export type Mode = 'intro' | 'sphere' | 'controls' | 'menu' | 'viewer';

/** Backdrops the viewer pages through, in video order. Index 0 is home. */
export const SCENES = [
    { id: 'studio', name: 'Studio' },
    { id: 'horizon', name: 'Horizon' },
    { id: 'dark', name: 'Dark' },
    { id: 'dune', name: 'Dunes' },
    { id: 'flower', name: 'Flower' },
] as const;

export type SceneId = (typeof SCENES)[number]['id'];

export type GlassState = { mode: Mode; scene: number };

export type GlassEvent =
    | { type: 'INTRO_DONE' }
    | { type: 'OPEN_CONTROLS' }
    | { type: 'COLLAPSE' }
    | { type: 'OPEN_MENU' }
    | { type: 'CLOSE_MENU' }
    | { type: 'SELECT_ITEM'; index: number }
    | { type: 'OPEN_VIEWER' }
    | { type: 'NEXT_SCENE' }
    | { type: 'PREV_SCENE' }
    | { type: 'CLOSE_VIEWER' }
    | { type: 'BACK' };

export const initialGlassState: GlassState = { mode: 'intro', scene: 0 };

const LAST_SCENE = SCENES.length - 1;

export function glassReducer(state: GlassState, event: GlassEvent): GlassState {
    const { mode, scene } = state;

    switch (event.type) {
        case 'INTRO_DONE':
            return mode === 'intro' ? { ...state, mode: 'sphere' } : state;
        case 'OPEN_CONTROLS':
            return mode === 'intro' || mode === 'sphere'
                ? { ...state, mode: 'controls' }
                : state;
        case 'COLLAPSE':
            return mode === 'controls' ? { ...state, mode: 'sphere' } : state;
        case 'OPEN_MENU':
            return mode === 'controls' ? { ...state, mode: 'menu' } : state;
        case 'CLOSE_MENU':
            return mode === 'menu' ? { ...state, mode: 'controls' } : state;
        case 'SELECT_ITEM':
            // Menu rows One–Four jump straight to scenes 1–4.
            return mode === 'menu'
                ? { mode: 'viewer', scene: event.index + 1 }
                : state;
        case 'OPEN_VIEWER':
            return mode === 'controls' ? { mode: 'viewer', scene: 0 } : state;
        case 'NEXT_SCENE':
            return mode === 'viewer' && scene < LAST_SCENE
                ? { ...state, scene: scene + 1 }
                : state;
        case 'PREV_SCENE':
            return mode === 'viewer' && scene > 0
                ? { ...state, scene: scene - 1 }
                : state;
        case 'CLOSE_VIEWER':
            return mode === 'viewer' ? { mode: 'sphere', scene: 0 } : state;
        case 'BACK':
            if (mode === 'menu') {
                return { ...state, mode: 'controls' };
            }

            if (mode === 'controls') {
                return { ...state, mode: 'sphere' };
            }

            if (mode === 'viewer') {
                return { mode: 'sphere', scene: 0 };
            }

            return state;
    }
}
