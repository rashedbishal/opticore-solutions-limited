/**
 * The page's scrollbar, floating over the page instead of in a column of its own, so whatever is behind it (the glass
 * waves, a picture, a dark band) reaches the window's edge. Scrolling itself stays the browser's: wheel, keys and
 * `scrollTo` work as before; this only draws the thumb and lets it be dragged.
 * Only for a mouse or trackpad: touch screens already draw their scrollbar over the page.
 */
export default function floatingScrollbar(): void {
    if (
        typeof window === 'undefined' ||
        !window.matchMedia?.('(pointer: fine)').matches ||
        document.querySelector('.float-scrollbar')
    ) {
        return;
    }

    const root = document.documentElement;
    const bar = document.createElement('div');
    const thumb = document.createElement('div');
    bar.className = 'float-scrollbar';
    bar.setAttribute('aria-hidden', 'true');
    bar.setAttribute('data-gl-skip', '');
    bar.hidden = true;
    thumb.className = 'float-scrollbar-thumb';
    bar.append(thumb);
    document.body.append(bar);
    root.classList.add('float-bar');

    const GAP = 3;
    let frame = 0;
    let size = 0;
    // where on the thumb it was taken hold of
    let grip: number | null = null;

    // a dialog or the open menu locks the page: no bar for a page that cannot be scrolled
    const locked = () =>
        [root, document.body].some(
            (el) => getComputedStyle(el).overflowY === 'hidden',
        );

    const draw = () => {
        frame = 0;
        const view = root.clientHeight;
        const all = root.scrollHeight;
        bar.hidden = all - view < 2 || locked();

        if (bar.hidden) {
            return;
        }

        const track = view - GAP * 2;
        size = Math.max(40, (track * view) / all);
        const at = GAP + ((track - size) * window.scrollY) / (all - view);
        thumb.style.height = `${size}px`;
        thumb.style.transform = `translateY(${at}px)`;
    };
    const later = () => {
        frame ||= requestAnimationFrame(draw);
    };

    const scrollToThumb = (top: number) => {
        const track = root.clientHeight - GAP * 2 - size;

        window.scrollTo({
            top:
                ((top - GAP) / Math.max(track, 1)) *
                (root.scrollHeight - root.clientHeight),
            behavior: 'instant',
        });
    };

    bar.addEventListener('pointerdown', (event) => {
        if (event.button !== 0) {
            return;
        }

        event.preventDefault();
        const box = thumb.getBoundingClientRect();
        // a press on the track brings the thumb's middle to the pointer, then drags it
        grip =
            event.clientY >= box.top && event.clientY <= box.bottom
                ? event.clientY - box.top
                : size / 2;
        bar.setPointerCapture(event.pointerId);
        bar.dataset.dragging = '';
        scrollToThumb(event.clientY - grip);
    });
    bar.addEventListener('pointermove', (event) => {
        if (grip !== null) {
            scrollToThumb(event.clientY - grip);
        }
    });
    const release = () => {
        grip = null;
        delete bar.dataset.dragging;
    };
    bar.addEventListener('pointerup', release);
    bar.addEventListener('pointercancel', release);
    // the wheel over the bar scrolls the page, as over a native one
    bar.addEventListener('wheel', (event) =>
        window.scrollBy({ top: event.deltaY, behavior: 'instant' }),
    );

    window.addEventListener('scroll', later, { passive: true });
    window.addEventListener('resize', later);

    // the page grows and shrinks without scrolling: new rows, a new page, a picture that has arrived
    if (window.ResizeObserver) {
        new ResizeObserver(later).observe(document.body);
    }

    new MutationObserver(later).observe(root, {
        attributes: true,
        attributeFilter: ['class', 'style', 'data-scroll-locked'],
    });
    new MutationObserver(later).observe(document.body, {
        attributes: true,
        childList: true,
        subtree: true,
        attributeFilter: ['class', 'style', 'data-scroll-locked'],
    });
    later();
}
