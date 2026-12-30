/**
 * Weak phones get a light version of the home page: still pictures where videos play, plain glass, and half the
 * frames. The same layout and movement, far less to compute. Computers and strong phones are untouched.
 *
 * A phone counts as weak when it asks to save data, has 4 GB of memory or less (told only over https), or has one of
 * the small graphics chips below. "?lite=1" or "?lite=0" in the address forces it, to try either on any device.
 */
const SMALL_CHIPS =
    /Mali-(4\d\d|T\d+|G31|G5[127])\b|Adreno \(TM\) ([3-5]\d\d|6[01]\d)\b|PowerVR|SwiftShader/i;

function graphicsChip() {
    const gl = document.createElement('canvas').getContext('webgl');

    if (!gl) {
        return '';
    }

    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const name = String(
        gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER),
    );
    gl.getExtension('WEBGL_lose_context')?.loseContext(); // (a phone allows only a few at once)

    return name;
}

export function isWeakPhone() {
    const forced = new URLSearchParams(location.search).get('lite');

    if (forced !== null) {
        return forced !== '0';
    }

    if (!matchMedia('(pointer: coarse)').matches) {
        return false;
    }

    if (navigator.connection?.saveData) {
        return true;
    }

    if (navigator.deviceMemory && navigator.deviceMemory <= 4) {
        return true;
    }

    return SMALL_CHIPS.test(graphicsChip());
}

/** Keeps a video on one picture: whatever asks it to play, it stops as soon as it has one. */
export function holdStill(video) {
    video.addEventListener('playing', () => video.pause());
}
