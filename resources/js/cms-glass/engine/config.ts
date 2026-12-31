// Part of the CMS glass engine (GlassEngine.ts); moved here unchanged on 2026-12-26.

// What becomes glass. Same families the CSS glass uses, so a failed WebGL start falls back to CSS.
export const CONTROLS =
    "button, a[data-icon], a[class*='rounded'][class*='px-'][class*='py-'], [role='button'], input:not([type='checkbox'], [type='radio'], [type='range'], [type='hidden'], [type='color'], [type='submit'], [type='button']), textarea";
export const PANELS =
    "[class*='bg-[#0'], [class*='bg-[#1'], [class*='bg-white/'], [class*='bg-black/'], [class*='bg-zinc-8'], [class*='bg-zinc-9']";
// Card-shaped areas that carry no background class of their own: rounded and bordered, or the portal panels.
export const GENERIC =
    "[data-gl-sheet], [class*='rounded-xl'][class*='border'], [class*='rounded-2xl'][class*='border'], [class*='rounded-3xl'][class*='border'], [class*='rounded-[2rem]'][class*='border'], [class*='rounded-lg'][class*='border'], .neo-panel, .neo-panel-elevated";
export const SKIP =
    "[role='switch']:not([data-glass]), [role='checkbox'], input[type='checkbox'], input[type='radio'], [role='option'], [data-plain], .gs-option, .gs-pill, .gs-goo-on, [data-gl-skip]";
// Anything inside a modal keeps the CSS glass (it sits above the page and must blur it).
export const MODAL =
    "[role='dialog'], [aria-modal='true'], .fixed.inset-0, .gs-pills, .gs-sheet";

export const MAX_ELEMENTS = 260;
export const WAVE_SCALE = 0.6; // the wave pass is drawn at this fraction of the canvas size
export const MARGIN = 34; // room around an element for its shadow

export const OVERSCAN = 140; // the glass canvas reaches this far above and below the screen
export const MARKS_REACH = 420; // pieces this far off the screen have their contents read already, ready for a scroll
export const SCROLL_REST = 160; // ms after the last scroll step before the page is read again
// Pieces that react or are held rise above their neighbours, but stay under the page's bars (scroll edge 20,
// header 30), so what is held passes beneath the header instead of showing through it.
export const Z_REACTING = '14';
export const Z_HELD = '16';
