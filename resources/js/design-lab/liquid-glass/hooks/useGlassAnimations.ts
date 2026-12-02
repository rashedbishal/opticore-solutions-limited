import type { GlassState } from '../states/glassMachine';
import type { RefObject } from 'react';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { useCallback, useRef } from 'react';
import { EASE } from '../animations/easing';
import {
    applyMode,
    introTransition,
    modeTransition,
} from '../animations/modeTransitions';
import { applyScene, sceneTransition } from '../animations/sceneTransitions';
import { SEL } from '../animations/selectors';

gsap.registerPlugin(useGSAP);

/**
 * Animates the glass whenever the React state changes. A new transition kills
 * the one in flight and starts from wherever the elements currently are, so
 * rapid clicks retarget instead of queueing or snapping.
 */
export function useGlassAnimations(
    scope: RefObject<HTMLElement | null>,
    { mode, scene }: GlassState,
    onIntroDone: () => void,
) {
    const previous = useRef<GlassState | null>(null);
    const modeTl = useRef<gsap.core.Timeline | null>(null);
    const sceneTl = useRef<gsap.core.Timeline | null>(null);

    useGSAP(
        () => {
            const last = previous.current;
            previous.current = { mode, scene };

            // First mount, StrictMode remount or HMR: draw the current state directly.
            if (!last || (last.mode === mode && last.scene === scene)) {
                modeTl.current?.kill();
                sceneTl.current?.kill();
                applyMode(mode);
                applyScene(scene);

                if (mode === 'intro') {
                    modeTl.current = introTransition().eventCallback(
                        'onComplete',
                        onIntroDone,
                    );
                }

                return;
            }

            if (last.mode !== mode) {
                modeTl.current?.kill();
                gsap.killTweensOf(
                    scope.current?.querySelector(SEL.blob) ?? [],
                    'scaleX,scaleY',
                );
                modeTl.current = modeTransition(last.mode, mode);
            }

            if (last.scene !== scene) {
                sceneTl.current?.kill();
                sceneTl.current = sceneTransition(last.scene, scene);
            }
        },
        { scope, dependencies: [mode, scene] },
    );

    /** The idle sphere swells slightly under the pointer. Ignored mid-transition. */
    const hoverSphere = useCallback(
        (over: boolean) => {
            const blob = scope.current?.querySelector(SEL.blob);

            if (!blob || modeTl.current?.isActive()) {
                return;
            }

            gsap.to(
                blob,
                over
                    ? {
                          scaleX: 1.035,
                          scaleY: 1.035,
                          duration: 0.5,
                          ease: EASE.spring,
                          overwrite: 'auto',
                      }
                    : {
                          scaleX: 1,
                          scaleY: 1,
                          duration: 0.7,
                          ease: 'elastic.out(1, 0.4)',
                          overwrite: 'auto',
                      },
            );
        },
        [scope],
    );

    return { hoverSphere };
}
