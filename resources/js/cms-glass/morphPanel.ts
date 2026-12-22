/**
 * A panel that opens out of the button that opened it, and folds back into it (Liquid Glass: "the bubble pops
 * open to reveal the content"). The whole panel starts as the button's own round shape, in the button's place, and
 * grows to its full size while its contents come out of a blur; closing plays the same thing backwards.
 */
export function morphPanel(
    panel: HTMLElement,
    button: HTMLElement | DOMRect,
    way: 'open' | 'close',
): Animation | null {
    const pr = panel.getBoundingClientRect();
    // a button that is already gone (the page took it away) can still be folded into, by where it last was
    const br =
        button instanceof HTMLElement ? button.getBoundingClientRect() : button;

    if (
        br.width < 4 ||
        pr.width < 4 ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
        return null;
    }

    const small = `translate(${(br.left - pr.left).toFixed(1)}px, ${(br.top - pr.top).toFixed(1)}px) scale(${(br.width / pr.width).toFixed(4)}, ${(br.height / pr.height).toFixed(4)})`;
    const full = 'translate(0px, 0px) scale(1, 1)';
    // a 50% radius on the panel becomes a circle once it is squeezed down to the button's size
    const round = '50%';
    const blurred = 'blur(7px) brightness(1.6)';
    const frames: Keyframe[] =
        way === 'open'
            ? [
                  {
                      transform: small,
                      borderRadius: round,
                      opacity: 0,
                      filter: blurred,
                      offset: 0,
                  },
                  {
                      transform: small,
                      borderRadius: round,
                      opacity: 1,
                      filter: blurred,
                      offset: 0.1,
                  },
                  {
                      transform: full,
                      borderRadius: '14%',
                      opacity: 1,
                      filter: 'blur(3px) brightness(1.2)',
                      offset: 0.62,
                  },
                  {
                      transform: full,
                      borderRadius: '0%',
                      opacity: 1,
                      filter: 'blur(0px) brightness(1)',
                      offset: 1,
                  },
              ]
            : [
                  {
                      transform: full,
                      borderRadius: '0%',
                      opacity: 1,
                      filter: 'blur(0px) brightness(1)',
                      offset: 0,
                  },
                  {
                      transform: full,
                      borderRadius: '14%',
                      opacity: 1,
                      filter: 'blur(4px) brightness(1.3)',
                      offset: 0.3,
                  },
                  {
                      transform: small,
                      borderRadius: round,
                      opacity: 1,
                      filter: blurred,
                      offset: 0.9,
                  },
                  {
                      transform: small,
                      borderRadius: round,
                      opacity: 0,
                      filter: blurred,
                      offset: 1,
                  },
              ];

    // while it runs the panel clips its contents to the rounded shape and grows from the button's corner
    panel.style.setProperty('transform-origin', '0 0');
    panel.style.setProperty('overflow', 'hidden');

    // closing: the panel stays on screen while it folds, even when the page has already moved it away
    if (way === 'close') {
        panel.style.setProperty('translate', '0 0', 'important');
    }

    const anim = panel.animate(frames, {
        duration: way === 'open' ? 760 : 540,
        easing:
            way === 'open'
                ? 'cubic-bezier(0.22, 1.18, 0.36, 1)'
                : 'cubic-bezier(0.55, 0, 0.35, 1)',
        fill: way === 'close' ? 'forwards' : 'none',
    });
    const done = () => {
        panel.style.removeProperty('transform-origin');
        panel.style.removeProperty('overflow');
        panel.style.removeProperty('translate');
    };
    anim.addEventListener('finish', () => way === 'open' && done());
    anim.addEventListener('cancel', done);

    return anim;
}
