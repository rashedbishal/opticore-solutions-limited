/**
 * The look of a quiet action: a link or button that leads somewhere or does something small ("Holidays", "← Back",
 * "Remove"). It is a glass capsule like every other control; the shared layer draws the glass. A record's own name in a
 * table and a link inside a sentence stay plain links. Main actions keep their blue (from-violet-600 ...) classes.
 */
const SHAPE =
    'max-w-full items-center text-center justify-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] font-semibold disabled:opacity-40';

/** beside a page title, or on its own under a page */
export const QUIET = `inline-flex ${SHAPE} min-h-10 px-4 py-2 text-sm`;
/** inside a row, a list or a card */
export const QUIET_SMALL = `inline-flex ${SHAPE} px-3 py-1.5 text-xs`;
/** the same for an action that takes something away */
export const QUIET_DANGER = `${QUIET_SMALL} text-red-300`;
