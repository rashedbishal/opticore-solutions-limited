import { glassTheme } from '../tokens';
import { useGlassTheme } from './GlassStage';

/** Light / dark switch for the lab (the only control left of the old tuner). */
export function ModeToggle() {
    const theme = useGlassTheme();

    return (
        <div data-no-scroll className="fixed top-4 right-4 z-50 font-sans">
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
        </div>
    );
}
