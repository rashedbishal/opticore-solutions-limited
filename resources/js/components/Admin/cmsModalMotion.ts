/**
 * How every CMS modal comes and goes: the screen lock's own choreography (LockModal), shared so that a form modal
 * appears and disappears exactly as the lock screen does. The pane fades in; on the way out it holds for the first
 * 30% of the time (so the glass layer can play the lens leaving) and then fades. The page behind is dimmed and
 * blurred, and that goes away with the same timing.
 */
/** how long a modal takes to go, and the share of that time it holds still before it fades (the glass layer reads both) */
export const MODAL_EXIT_SECONDS = 0.5;
export const MODAL_EXIT_HOLD = 0.3;

export const MODAL_EXIT = {
    opacity: [0.99, 0.99, 0],
    transition: {
        duration: MODAL_EXIT_SECONDS,
        times: [0, MODAL_EXIT_HOLD, 1],
        ease: ['linear', 'easeOut'] as ['linear', 'easeOut'],
    },
};

/** the way in: a quick fade that settles gently */
export const MODAL_ENTER = {
    duration: 0.28,
    ease: 'easeOut' as const,
};

export const MODAL_BACKDROP_STYLE = {
    background: 'rgba(20, 24, 52, 0.38)',
    backdropFilter: 'blur(14px) saturate(1.1)',
    WebkitBackdropFilter: 'blur(14px) saturate(1.1)',
};

/**
 * The backdrop of a modal that opens over another modal (an error notice over a form): the page is already dimmed and
 * blurred by the first one, so this one only tints, and the form underneath stays clearly visible.
 */
export const MODAL_BACKDROP_STYLE_NESTED = {
    background: 'rgba(20, 24, 52, 0.16)',
};
