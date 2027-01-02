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

// In-between chips (a Galaxy A34's Mali-G68): too slow for the full version while scrolling, fast enough to play
// videos and draw the glass buttons. They scroll like a weak phone and get those back while the page rests.
const MID_CHIPS = /Mali-(G68|G72|G76)\b|Adreno \(TM\) 6[2-4]\d\b/i;

/** "?lite=mid" forces it. */
export function isMidPhone() {
    const forced = new URLSearchParams(location.search).get('lite');

    if (forced !== null) {
        return forced === 'mid';
    }

    return (
        matchMedia('(pointer: coarse)').matches &&
        !remembered() &&
        !navigator.connection?.saveData &&
        !(navigator.deviceMemory && navigator.deviceMemory <= 4) &&
        MID_CHIPS.test(graphicsChip())
    );
}

export function isWeakPhone() {
    const forced = new URLSearchParams(location.search).get('lite');

    if (forced !== null) {
        return forced !== '0';
    }

    if (!matchMedia('(pointer: coarse)').matches) {
        return isWeakComputer();
    }

    // this phone dropped frames on an earlier visit (see watchFrameRate), so it starts with the light version
    if (remembered()) {
        return true;
    }

    if (navigator.connection?.saveData) {
        return true;
    }

    if (navigator.deviceMemory && navigator.deviceMemory <= 4) {
        return true;
    }

    return SMALL_CHIPS.test(graphicsChip());
}

// A graphics chip that draws in software: every pixel is worked out by the processor.
const SOFTWARE_CHIPS = /SwiftShader|llvmpipe|softpipe|Basic Render|Software/i;

/**
 * A computer too weak for the full version: it asks to save data, has 4 GB of memory or less (Chrome tells it only over
 * https), two processor cores or fewer, or draws in software (no usable graphics card). Measured with the processor
 * slowed six times, the full page fell to 43 frames a second with frames up to 200 ms, the light version held 118.
 * Anything these checks miss is caught by watchFrameRate while the visitor scrolls.
 */
function isWeakComputer() {
    if (remembered() || navigator.connection?.saveData) {
        return true;
    }

    if (navigator.deviceMemory && navigator.deviceMemory <= 4) {
        return true;
    }

    if (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2) {
        return true;
    }

    return SOFTWARE_CHIPS.test(graphicsChip());
}

const KEY = 'osl-lite';
const KEEP_DAYS = 30;

/** Whether an earlier visit found this phone too slow for the full version (kept for 30 days, then it is tried again). */
function remembered() {
    try {
        const since = Number(localStorage.getItem(KEY));

        return since > 0 && Date.now() - since < KEEP_DAYS * 86400000;
    } catch {
        return false;
    }
}

/**
 * A phone the checks above did not catch may still be too slow for the full version (an iPhone, which has none of those
 * hints, or an Android phone with plenty of memory but a slow chip). So once the page has settled, the frames are timed
 * for a few seconds; if most of them take longer than 33 ms (under 30 a second) the phone is remembered as weak and the
 * page restarts at once, in the light version, which every later visit then starts in. Computers, phones that already
 * have the light version and an address with "?lite=" are never touched. Returns what to undo.
 */
export function watchFrameRate() {
    const forced = new URLSearchParams(location.search).get('lite') !== null;

    if (forced) {
        return () => {};
    }

    return matchMedia('(pointer: coarse)').matches
        ? watchPhone()
        : watchComputer();
}

/**
 * On a computer the page is at rest until the visitor scrolls (a resting page is smooth even on a weak machine), so
 * only frames drawn while scrolling are timed. After 90 of them (at least ten of them over 33 ms and those taking a third of the time, or five of them freezing for over 100 ms) the computer is
 * remembered as weak and the page restarts in the light version, which every later visit then starts in.
 */
function watchComputer() {
    const SAMPLE = 90;
    let frame = 0;
    let last = 0;
    let moved = 0;
    let slow = 0;
    let total = 0;
    let spent = 0;
    let slowTime = 0;
    let frozen = 0;
    let stopped = false;

    const onScroll = () => {
        moved = performance.now();
    };

    const step = (now) => {
        if (stopped) {
            return;
        }

        const dt = now - last;

        if (document.hidden || dt > 500) {
            // (a hidden tab, a stall of the whole machine: not what scrolling costs)
            last = 0;
        }

        if (last && now - moved < 120) {
            total++;

            spent += dt;

            if (dt > 33) {
                slow++;
                slowTime += dt;
            }

            if (dt > 100) {
                frozen++;
            }

            if (total >= SAMPLE) {
                if ((slow >= 10 && slowTime / spent >= 0.33) || frozen >= 5) {
                    try {
                        localStorage.setItem(KEY, String(Date.now()));
                    } catch {
                        return; // (it could not be remembered: no restart, or it would be asked every time)
                    }

                    location.reload();

                    return;
                }

                slow = total = spent = slowTime = frozen = 0; // (fast enough so far: keep watching a while, in case it slows later)

                if (++checked >= 4) {
                    return;
                }
            }
        }

        last = now;
        frame = requestAnimationFrame(step);
    };

    let checked = 0;

    addEventListener('scroll', onScroll, { passive: true, capture: true });
    addEventListener('wheel', onScroll, { passive: true });
    frame = requestAnimationFrame(step);

    return () => {
        stopped = true;
        cancelAnimationFrame(frame);
        removeEventListener('scroll', onScroll, { capture: true });
        removeEventListener('wheel', onScroll);
    };
}

function watchPhone() {
    const SETTLE = 3000; // the opening and the first loads are over
    const WATCH = 4000;
    let frame = 0;
    let timer = 0;
    let last = 0;
    let slow = 0;
    let total = 0;
    let began = 0;
    let stopped = false;

    const step = (now) => {
        if (stopped) {
            return;
        }

        if (document.hidden) {
            // (a hidden tab draws nothing: start the count again when it is back)
            last = 0;
            slow = total = 0;
            began = 0;
        } else if (last) {
            began = began || now;
            total++;

            if (now - last > 33) {
                slow++;
            }

            if (now - began >= WATCH) {
                if (total >= 20 && slow / total >= 0.6) {
                    try {
                        localStorage.setItem(KEY, String(Date.now()));
                    } catch {
                        return; // (it could not be remembered: no restart, or it would be asked every time)
                    }

                    location.reload();
                }

                return;
            }
        }

        last = now;
        frame = requestAnimationFrame(step);
    };

    timer = window.setTimeout(() => {
        frame = requestAnimationFrame(step);
    }, SETTLE);

    return () => {
        stopped = true;
        clearTimeout(timer);
        cancelAnimationFrame(frame);
    };
}
