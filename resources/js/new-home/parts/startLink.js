/**
 * "Grow your business" opens the services page. The button can be dragged about like a drop of water, so a press
 * that moved it is not a click. Returns a cleanup function.
 */
export function initStartLink(button) {
    let downAt = null;
    const down = (e) => {
        downAt = [e.clientX, e.clientY];
    };
    const click = (e) => {
        const dragged =
            downAt &&
            e.detail !== 0 &&
            Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 8;
        downAt = null;

        if (!dragged) {
            window.location.assign('/start-services');
        }
    };
    button.addEventListener('pointerdown', down);
    button.addEventListener('click', click);

    return () => {
        button.removeEventListener('pointerdown', down);
        button.removeEventListener('click', click);
    };
}
