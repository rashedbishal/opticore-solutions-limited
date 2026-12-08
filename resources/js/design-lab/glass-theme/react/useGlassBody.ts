import type { BodyOptions, GlassBodyHandle } from '../renderer/GlassEngine';
import type { RefObject } from 'react';
import { useEffect, useRef } from 'react';
import { useGlassEngine } from './GlassStage';

/**
 * Turns a DOM element into a jelly glass body. The element keeps doing
 * layout, input and accessibility; the engine follows its box every frame,
 * draws the glass where it is, and moves the element with the jelly.
 *
 * Returns a ref to the body handle, for use in event handlers only.
 */
export function useGlassBody(
    ref: RefObject<HTMLElement | null>,
    options: BodyOptions,
) {
    const engine = useGlassEngine();
    const handle = useRef<GlassBodyHandle | null>(null);
    const {
        variant,
        radius,
        content,
        frost,
        draggable,
        label,
        elastic,
        exact,
        follow,
        mark,
    } = options;

    useEffect(() => {
        const el = ref.current;

        if (!el) {
            return;
        }

        const body = engine.register(el, {
            variant,
            radius,
            content,
            frost,
            draggable,
            label,
            elastic,
            exact,
            follow,
            mark,
        });
        handle.current = body;

        return () => {
            body.dispose();
            handle.current = null;
        };
        // Label changes are applied below without re-creating the body.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [
        engine,
        ref,
        variant,
        radius,
        content,
        frost,
        draggable,
        elastic,
        exact,
        follow,
        mark,
    ]);

    useEffect(() => {
        if (label !== undefined) {
            handle.current?.setLabel(label);
        }
    }, [label]);

    return handle;
}
