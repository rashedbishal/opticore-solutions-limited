/**
 * How every CMS modal comes and goes: the screen lock's own choreography (LockModal), shared so that a form modal
 * appears and disappears exactly as the lock screen does. The pane fades in; on the way out it holds for the first
 * 45% of the time (so the glass layer can play the lens leaving) and then fades. The page behind is dimmed and
 * blurred, and that goes away with the same timing.
 */
export const MODAL_EXIT = {
    opacity: [0.99, 0.99, 0],
    transition: {
        duration: 0.95,
        times: [0, 0.45, 1],
        ease: ['linear', 'easeInOut'] as ['linear', 'easeInOut'],
    },
};

export const MODAL_BACKDROP_STYLE = {
    background: 'rgba(20, 24, 52, 0.38)',
    backdropFilter: 'blur(14px) saturate(1.1)',
    WebkitBackdropFilter: 'blur(14px) saturate(1.1)',
};
