import type { EngineStatus } from '../renderer/GlassEngine';
import type { CSSProperties, ReactNode } from 'react';
import {
    createContext,
    useContext,
    useEffect,
    useRef,
    useState,
    useSyncExternalStore,
} from 'react';
import { GlassEngine } from '../renderer/GlassEngine';
import { glassTheme } from '../tokens';

export const GlassEngineContext = createContext<GlassEngine | null>(null);

export function useGlassEngine() {
    const engine = useContext(GlassEngineContext);

    if (!engine) {
        throw new Error(
            'Glass components must be rendered inside <GlassStage>.',
        );
    }

    return engine;
}

export function useEngineStatus(engine: GlassEngine): EngineStatus {
    return useSyncExternalStore(
        engine.subscribe,
        engine.getStatus,
        () => 'idle',
    );
}

/** The current theme; re-renders when it changes (a new object each change). */
export function useGlassTheme() {
    return useSyncExternalStore(
        glassTheme.subscribe,
        glassTheme.get,
        glassTheme.get,
    );
}

/**
 * The glass world: one full-screen WebGL canvas behind the page content.
 * Everything glass on the page is drawn by this canvas; DOM elements above
 * it stay transparent and handle layout, input, focus and accessibility.
 * Without WebGL2 it falls back to a CSS rendition (`.gl-fallback`).
 */
export function GlassStage({
    children,
    droplet = false,
}: {
    children: ReactNode;
    /** Water-droplet motion (bounce, necks, white tap). Set once. */
    droplet?: boolean;
}) {
    const [engine] = useState(() => new GlassEngine(glassTheme, droplet));
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const status = useEngineStatus(engine);
    const theme = useGlassTheme();
    const { palette } = theme;

    useEffect(() => {
        const canvas = canvasRef.current;

        if (!canvas) {
            return;
        }

        engine.mount(canvas);

        return () => engine.unmount();
    }, [engine]);

    // DOM text uses the same palette as the glass, via CSS variables.
    const vars = {
        '--gl-ink': palette.ink,
        '--gl-ink-active': palette.inkActive,
        '--gl-ink-muted': palette.inkMuted,
        '--gl-canvas-top': palette.canvasTop,
        '--gl-canvas-bottom': palette.canvasBottom,
        '--gl-accent': palette.liquid[1],
        '--gl-font': theme.typography.family,
    } as CSSProperties;

    return (
        <GlassEngineContext value={engine}>
            <div
                className={`gl-stage ${status === 'fallback' ? 'gl-fallback' : ''}`}
                style={vars}
            >
                <canvas
                    ref={canvasRef}
                    className="gl-canvas"
                    aria-hidden="true"
                />
                <div className="gl-content">{children}</div>
            </div>
        </GlassEngineContext>
    );
}
