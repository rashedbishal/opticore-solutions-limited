import type { Mode } from '../../states/glassMachine';
import type { CSSProperties, MouseEvent } from 'react';
import { useCallback, useEffect, useReducer, useRef } from 'react';
import { SHEET, STAGE_H, STAGE_W } from '../../animations/shapes';
import { useGlassAnimations } from '../../hooks/useGlassAnimations';
import { useStageScale } from '../../hooks/useStageScale';
import {
    glassReducer,
    initialGlassState,
    SCENES,
} from '../../states/glassMachine';
import { ControlBar } from './ControlBar';
import { GlassSurface } from './GlassSurface';
import { MenuList } from './MenuList';
import { SceneBackdrops, SceneGrid } from './SceneBackdrops';
import { CloseButton, PagerButtons } from './ViewerControls';

const centered = 'top-1/2 left-1/2';
const FOCUS_GROUP: Record<Mode, string> = {
    intro: 'sphere',
    sphere: 'sphere',
    controls: 'controls',
    menu: 'menu',
    viewer: 'viewer',
};

/** Focus the group's preferred control, else its first enabled one, else the viewer's close button. */
function focusInto(root: HTMLElement | null, mode: Mode) {
    const group = `[data-group="${FOCUS_GROUP[mode]}"]`;
    const target =
        root?.querySelector<HTMLElement>(
            `${group} [data-autofocus]:not(:disabled)`,
        ) ??
        root?.querySelector<HTMLElement>(`${group} button:not(:disabled)`) ??
        root?.querySelector<HTMLElement>('[data-group="viewer-close"] button');
    target?.focus({ preventScroll: true });
}

function announcement(mode: Mode, scene: number) {
    if (mode === 'controls') {
        return 'Controls open';
    }

    if (mode === 'menu') {
        return 'Scene menu open';
    }

    if (mode === 'viewer') {
        return `Scene ${scene + 1} of ${SCENES.length}: ${SCENES[scene].name}`;
    }

    return '';
}

/**
 * Interactive liquid-glass control, modelled on references/Screencast…webm.
 * React owns the state (see states/glassMachine.ts); GSAP animates between states.
 */
export function LiquidGlassApp() {
    const [state, dispatch] = useReducer(glassReducer, initialGlassState);
    const { mode, scene } = state;
    const scope = useRef<HTMLDivElement>(null);
    const scale = useStageScale();

    const onIntroDone = useCallback(() => dispatch({ type: 'INTRO_DONE' }), []);
    const { hoverSphere } = useGlassAnimations(scope, state, onIntroDone);

    // Escape steps back one level from anywhere.
    useEffect(() => {
        const onKey = (e: KeyboardEvent) =>
            e.key === 'Escape' && dispatch({ type: 'BACK' });
        window.addEventListener('keydown', onKey);

        return () => window.removeEventListener('keydown', onKey);
    }, []);

    // Move focus into the newly active layer so keyboard users never land on an inert one.
    const lastMode = useRef(mode);
    useEffect(() => {
        const from = lastMode.current;
        lastMode.current = mode;

        if (from === mode || from === 'intro') {
            return;
        }

        focusInto(scope.current, mode);
    }, [mode]);

    // Paging to either end disables the focused chevron, which drops focus to <body>.
    useEffect(() => {
        if (mode === 'viewer' && document.activeElement === document.body) {
            focusInto(scope.current, mode);
        }
    }, [mode, scene]);

    // Clicking empty space dismisses the menu or the control pill, like a popover.
    const onBackdropClick = (e: MouseEvent) => {
        if ((e.target as Element).closest('[data-glass]')) {
            return;
        }

        if (mode === 'menu') {
            dispatch({ type: 'CLOSE_MENU' });
        } else if (mode === 'controls') {
            dispatch({ type: 'COLLAPSE' });
        }
    };

    const isSphere = mode === 'intro' || mode === 'sphere';
    const lightInk = SCENES[scene].id === 'dark';
    const ink = {
        '--glass-ink': lightInk ? '#f4f4f5' : '#111111',
        '--glass-halo': lightInk
            ? 'rgb(0 0 0 / 0.45)'
            : 'rgb(255 255 255 / 0.55)',
    };

    return (
        <main
            ref={scope}
            onClick={onBackdropClick}
            className="relative h-dvh w-full overflow-hidden select-none"
            style={ink as CSSProperties}
        >
            <h1 className="sr-only">Liquid glass control</h1>
            <SceneBackdrops />

            {/* Fixed 1839 × 988 stage in the reference video's pixel space, scaled to fit. */}
            <div
                className="pointer-events-none absolute top-1/2 left-1/2"
                style={{
                    width: STAGE_W,
                    height: STAGE_H,
                    transform: `translate(-50%, -50%) scale(${scale})`,
                }}
            >
                <SceneGrid />

                <GlassSurface
                    anim="sheet"
                    variant="sheet"
                    className="top-0 left-1/2"
                    style={{
                        width: SHEET.width,
                        height: SHEET.height,
                        borderRadius: SHEET.radius,
                    }}
                >
                    <div className="absolute bottom-[40px] left-1/2 h-[16px] w-[500px] -translate-x-1/2 rounded-full bg-white" />
                </GlassSurface>

                <GlassSurface
                    anim="bridge"
                    className={`${centered} rounded-[40px]`}
                />
                <GlassSurface
                    anim="bud"
                    interactive={mode === 'viewer'}
                    className={centered}
                >
                    <CloseButton
                        active={mode === 'viewer'}
                        onClose={() => dispatch({ type: 'CLOSE_VIEWER' })}
                    />
                </GlassSurface>

                <GlassSurface anim="blob" interactive className={centered}>
                    <div
                        data-group="sphere"
                        inert={!isSphere}
                        className={`absolute inset-0 ${isSphere ? '' : 'pointer-events-none'}`}
                    >
                        <button
                            type="button"
                            aria-label="Open controls"
                            data-autofocus
                            onClick={() => dispatch({ type: 'OPEN_CONTROLS' })}
                            onPointerEnter={() => hoverSphere(true)}
                            onPointerLeave={() => hoverSphere(false)}
                            className="absolute inset-0 cursor-pointer rounded-full focus-visible:outline-[6px] focus-visible:outline-offset-[-10px] focus-visible:outline-(--glass-ink)"
                        />
                    </div>
                    <ControlBar
                        active={mode === 'controls'}
                        onBack={() => dispatch({ type: 'COLLAPSE' })}
                        onOpenMenu={() => dispatch({ type: 'OPEN_MENU' })}
                        onOpenViewer={() => dispatch({ type: 'OPEN_VIEWER' })}
                    />
                    <MenuList
                        active={mode === 'menu'}
                        currentScene={scene}
                        onSelect={(index) =>
                            dispatch({ type: 'SELECT_ITEM', index })
                        }
                    />
                    <PagerButtons
                        active={mode === 'viewer'}
                        canPrev={scene > 0}
                        canNext={scene < SCENES.length - 1}
                        onPrev={() => dispatch({ type: 'PREV_SCENE' })}
                        onNext={() => dispatch({ type: 'NEXT_SCENE' })}
                    />
                </GlassSurface>
            </div>

            <p className="sr-only" aria-live="polite">
                {announcement(mode, scene)}
            </p>
        </main>
    );
}
