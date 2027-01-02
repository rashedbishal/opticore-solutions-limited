/**
 * The scroll indicator: there while the page is at its start, gone as soon as the logo begins to move, back when
 * the visitor returns. Returns a cleanup function.
 *
 * "Grow with us" is there from the very beginning too, so the indicator sits just above it (the project lead's
 * order, 2027-01-02), at whatever place the button has on this screen (its place changes with the screen size).
 */
export function initScrollCue(cue, icon) {
    const update = () =>
        cue.classList.toggle('oc-cue-off', (icon.logoState?.f ?? 0) > 1);
    const start = document.getElementById('startNow');
    const GAP = 14;

    const place = () => {
        const page = cue.offsetParent;

        if (!start || !page) {
            return;
        }

        // (offsetTop ignores the button's own centring and its forming animation)
        const top = start.offsetTop - start.offsetHeight / 2;

        cue.style.bottom = `${Math.max(0, page.clientHeight - top + GAP)}px`;
    };

    place();
    document.addEventListener('opticore:logomove', update);
    addEventListener('resize', place);

    return () => {
        document.removeEventListener('opticore:logomove', update);
        removeEventListener('resize', place);
    };
}
