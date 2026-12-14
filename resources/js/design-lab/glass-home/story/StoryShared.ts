/**
 * What the services story shares with the homepage, which owns the logo
 * tiles and the project panel. Plain mutable state, written through methods
 * (the story's frame loop and refs write it; nothing here triggers renders).
 */
export class StoryShared {
    /** Scroll progress, 0–1 (written by the story every frame). */
    progress = 0;
    /** Where the logo tiles should sit (the story's logo slot). */
    logoSlot: HTMLElement | null = null;
    /** Scrolling is paused (a project panel is open). */
    paused = false;
    private restartFn: () => void = () => {};

    setProgress(value: number) {
        this.progress = value;
    }

    setSlot(el: HTMLElement | null) {
        this.logoSlot = el;
    }

    setPaused(value: boolean) {
        this.paused = value;
    }

    /** The story registers how to go back to its opening scene. */
    onRestart(fn: () => void) {
        this.restartFn = fn;
    }

    /** Go back to the opening scene (where the name field is). */
    restart() {
        this.restartFn();
    }
}
