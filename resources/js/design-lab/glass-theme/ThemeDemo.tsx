import './glass-theme.css';

import { GlassButton, GlassField, GlassPanel } from './react/components';
import { GlassStage } from './react/GlassStage';
import { TuningPanel } from './react/TuningPanel';

/**
 * Theme specimens: the same material in each physics preset, a container
 * and a field. Use the Tune panel (top right) to adjust any token live.
 */
export default function ThemeDemo() {
    return (
        <GlassStage>
            <main className="mx-auto flex min-h-dvh max-w-5xl flex-col items-center justify-center gap-16 px-4 py-24">
                <header className="text-center">
                    <h1 className="text-3xl font-semibold tracking-tight text-(--gl-ink-active) sm:text-4xl">
                        Glass theme · iteration 1
                    </h1>
                    <p className="mt-3 text-(--gl-ink-muted)">
                        Hover, press and drag across the glass. Open “Tune” to
                        adjust the theme live.
                    </p>
                </header>

                <section
                    aria-label="Physics presets"
                    className="flex flex-wrap items-center justify-center gap-10"
                >
                    <figure className="flex flex-col items-center gap-4">
                        <GlassButton
                            label="Water"
                            preset="water"
                            style={{ width: 220, height: 72 }}
                        />
                        <figcaption className="text-sm text-(--gl-ink-muted)">
                            Water packet
                        </figcaption>
                    </figure>
                    <figure className="flex flex-col items-center gap-4">
                        <GlassButton
                            label="Jelly"
                            preset="jelly"
                            style={{ width: 220, height: 72 }}
                        />
                        <figcaption className="text-sm text-(--gl-ink-muted)">
                            Jelly
                        </figcaption>
                    </figure>
                    <figure className="flex flex-col items-center gap-4">
                        <GlassButton
                            label="Firm"
                            preset="firm"
                            style={{ width: 220, height: 72 }}
                        />
                        <figcaption className="text-sm text-(--gl-ink-muted)">
                            Firm glass
                        </figcaption>
                    </figure>
                </section>

                <GlassPanel
                    radius={36}
                    className="flex w-full max-w-md flex-col gap-4 p-7"
                >
                    <h2 className="text-lg font-medium text-(--gl-ink-active)">
                        Container
                    </h2>
                    <p className="text-sm leading-relaxed text-(--gl-ink)">
                        Long text stays real DOM on top of the glass: crisp,
                        selectable and readable.
                    </p>
                    <label
                        htmlFor="specimen-field"
                        className="text-sm font-medium text-(--gl-ink)"
                    >
                        Text field
                    </label>
                    <GlassField
                        id="specimen-field"
                        className="h-14"
                        placeholder="Type here"
                    />
                </GlassPanel>
            </main>
            <TuningPanel />
        </GlassStage>
    );
}
