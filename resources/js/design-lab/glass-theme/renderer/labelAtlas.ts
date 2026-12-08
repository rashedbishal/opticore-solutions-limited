import type { Typography } from '../tokens';

/**
 * Short labels (button text) are drawn into a texture so the shader can
 * refract and ripple them with the glass. Each slot has two rows: the
 * regular weight and the active (hover) weight, cross-faded in the shader.
 * The real text also stays in the DOM, visually hidden, for accessibility.
 */
export const LABEL_SLOTS = 6;

export class LabelAtlas {
    readonly canvas: HTMLCanvasElement;
    /** Set when the canvas changed and must be uploaded to the GPU. */
    dirty = true;
    rowHeight = 96;
    private readonly labels: (string | null)[] = new Array(LABEL_SLOTS).fill(
        null,
    );
    /** Half the width of each slot's text, CSS px. */
    private readonly halves: number[] = new Array(LABEL_SLOTS).fill(0);
    private dpr = 1;
    private typography: Typography | null = null;

    constructor() {
        this.canvas = document.createElement('canvas');
    }

    get width() {
        return this.canvas.width;
    }

    get height() {
        return this.canvas.height;
    }

    claim(text: string): number {
        const slot = this.labels.indexOf(null);

        if (slot === -1) {
            return -1;
        }

        this.labels[slot] = text;
        this.redraw();

        return slot;
    }

    update(slot: number, text: string) {
        if (slot < 0 || this.labels[slot] === text) {
            return;
        }

        this.labels[slot] = text;
        this.redraw();
    }

    release(slot: number) {
        if (slot < 0) {
            return;
        }

        this.labels[slot] = null;
        this.redraw();
    }

    halfWidth(slot: number) {
        return this.halves[slot] ?? 0;
    }

    configure(dpr: number, typography: Typography) {
        const changed =
            dpr !== this.dpr ||
            JSON.stringify(typography) !== JSON.stringify(this.typography);

        if (!changed) {
            return;
        }

        this.dpr = dpr;
        this.typography = { ...typography };
        this.redraw();

        // Web fonts may not be ready on first draw; redraw once they are.
        const font = this.font(typography.labelWeight);

        document.fonts?.load(font).then(
            () => this.redraw(),
            () => {},
        );
    }

    private font(weight: number) {
        const t = this.typography;

        return t
            ? `${weight} ${t.labelSize * this.dpr}px ${t.family}`
            : '16px sans-serif';
    }

    private redraw() {
        const t = this.typography;

        if (!t) {
            return;
        }

        this.rowHeight = Math.ceil(t.labelSize * this.dpr * 2.2);
        const height = this.rowHeight * LABEL_SLOTS * 2;

        if (this.canvas.width !== 1024 || this.canvas.height !== height) {
            this.canvas.width = 1024;
            this.canvas.height = height;
        }

        const ctx = this.canvas.getContext('2d');

        if (!ctx) {
            return;
        }

        ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        this.labels.forEach((text, slot) => {
            if (!text) {
                return;
            }

            [t.labelWeight, t.labelWeightActive].forEach((weight, row) => {
                ctx.font = this.font(weight);

                if ('letterSpacing' in ctx) {
                    (
                        ctx as CanvasRenderingContext2D & {
                            letterSpacing: string;
                        }
                    ).letterSpacing =
                        `${t.labelTracking * t.labelSize * this.dpr}px`;
                }

                const y = (slot * 2 + row + 0.5) * this.rowHeight;
                ctx.fillText(text, this.canvas.width / 2, y);
                this.halves[slot] = ctx.measureText(text).width / this.dpr / 2;
            });
        });

        this.dirty = true;
    }
}
