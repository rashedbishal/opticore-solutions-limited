// The centre ball's growth over the screen, for weak phones. Growing it inside the logo's SVG repaints the whole logo,
// gradients and masks included, at a huge size on every step; this is a plain circle of the same colours on top,
// which the graphics chip only scales.

const SIZE = 512; // drawn once at this size; a smooth gradient takes the enlargement well

// the ball's colours (#ocBall in markup.html), with its soft light (#ocGlow) over them
const PAINT = [
    'radial-gradient(circle closest-side, rgba(255,255,255,.18), rgba(243,212,255,.1) 25%, transparent 80%)',
    'radial-gradient(circle closest-side, #fffff7, #f5dbff 8%, #f0ccff 16.4%, #e9a6ff 24.7%, #df89fe 33%, #d36ffc 41%, #c657fa 49%, #b842f8 57.5%, #a83af1 66%, #9932ea 74%, #8a2ce3 82%, #7425d7)',
].join(', ');

export function createGrowBall(hero) {
    const ball = document.createElement('div');
    ball.className = 'oc-grow';
    ball.setAttribute('aria-hidden', 'true');
    ball.style.cssText = `position:absolute;left:0;top:0;width:${SIZE}px;height:${SIZE}px;margin:${-SIZE / 2}px 0 0 ${-SIZE / 2}px;border-radius:50%;pointer-events:none;z-index:1;will-change:transform;visibility:hidden;background:${PAINT};`;
    hero.appendChild(ball);

    return {
        /** The circle's centre (within the hero) and radius, in screen pixels. */
        show(x, y, radius) {
            ball.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${((radius * 2) / SIZE).toFixed(4)})`;
            ball.style.visibility = '';
        },
        hide() {
            ball.style.visibility = 'hidden';
        },
        remove() {
            ball.remove();
        },
    };
}
