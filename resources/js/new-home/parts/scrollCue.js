/**
 * The scroll indicator: there while the page is at its start, gone as soon as the logo begins to move, back when
 * the visitor returns. Returns a cleanup function.
 */
export function initScrollCue(cue, icon) {
    const update = () =>
        cue.classList.toggle('oc-cue-off', (icon.logoState?.f ?? 0) > 1);
    document.addEventListener('opticore:logomove', update);

    return () => document.removeEventListener('opticore:logomove', update);
}
