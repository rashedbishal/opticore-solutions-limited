/* eslint-disable */
// @ts-nocheck
/*
 * The OSL demo page's behaviour, carried over from /home/rashed/Desktop/OSL_demo/index.html exactly as written:
 * the demo's thirteen inline scripts, started here in their original order. Each now lives in its own module under
 * ./parts (moved there unchanged); what they used to share through one scope comes from ./shared.js and
 * ./clipPool.js, made afresh on every start.
 * Only these things differ from the demo:
 *   - the scripts run inside startNewHome() and hand back one cleanup function (the demo's init*() functions
 *     already return destroy(), React-useEffect style);
 *   - Lenis comes from the npm package (same version, 1.0.32) instead of the unpkg <script>;
 *   - the sprout clip is the file /new-home/sprout.mp4 instead of an embedded base64 string.
 */
import { beginStart, LITE, PHONE } from './shared.js';
import { watchFrameRate } from './lite.js';
import { initLogoIntro } from './parts/logoIntro.js';
import { initLogoScroll } from './parts/logoScroll.js';
import { initWaveBackground } from './parts/waveBackground.js';
import { initLiquidButton } from './parts/liquidButton.js';
import { initConeGlass } from './parts/coneGlass.js';
import { initLogoReels } from './parts/logoReels.js';
import { initServiceIcons } from './parts/serviceIcons.js';
import { initVideoSwarm } from './parts/videoSwarm.js';
import { initLogoGlow } from './parts/logoGlow.js';
import { initBrandStory } from './parts/brandStory.js';
import { initSproutReveal } from './parts/sproutReveal.js';
import { initStartLink } from './parts/startLink.js';
import { initScrollCue } from './parts/scrollCue.js';
import { initFrameCounter } from './parts/frameCounter.js';

export function startNewHome(videos, services, brands) {
    // the values the parts share (cleanups, PHONE, the CMS's videos, the clip pools) are made afresh for this start
    // (shared.js)
    const cleanups = beginStart(videos, services, brands);

    // ---- how each part is started ----
    // In the demo every script is its own <script>: one that fails does not stop the others. Here they share one
    // function, so each part is started on its own, and an error in one is logged while the rest carry on.
    const run = (name, start) => {
        try {
            return start();
        } catch (error) {
            console.error('[new-home] ' + name + ' failed', error);
            return null;
        }
    };
    // ------------------------------------------------------------ script block 1

    // (in the demo a classic script's function declarations are properties of window, and the restart in
    // initLogoScroll looks the opening up there; inside this module that has to be done by hand)
    window.initLogoIntro = initLogoIntro;
    cleanups.push(() => {
        delete window.initLogoIntro;
    });
    cleanups.push(
        run('intro', () => initLogoIntro(document.querySelector('.oc-icon'))),
    );
    // ------------------------------------------------------------ script block 2
    cleanups.push(
        run('scroll', () => initLogoScroll(document.querySelector('.oc-hero'))),
    );
    // ------------------------------------------------------------ script block 3

    cleanups.push(
        run('wave', () =>
            initWaveBackground(document.getElementById('waveCanvas')),
        ),
    );
    // ------------------------------------------------------------ script block 4

    // Must run after initWaveBackground, so each frame the waves are drawn first
    cleanups.push(
        run('button', () =>
            initLiquidButton(
                document.getElementById('startNow'),
                document.getElementById('waveCanvas'),
            ),
        ),
    );
    // ------------------------------------------------------------ script block 5
    // after initWaveBackground, so each frame the waves are drawn before they are copied
    cleanups.push(
        run('cone', () =>
            initConeGlass(
                document.querySelector('.oc-icon'),
                document.getElementById('waveCanvas'),
            ),
        ),
    );
    // ------------------------------------------------------------ script block 6
    cleanups.push(
        run('reels', () => initLogoReels(document.querySelector('.oc-icon'))),
    );
    // ------------------------------------------------------------ script block 7
    cleanups.push(
        run('icons', () =>
            initServiceIcons(
                document.querySelector('.oc-icon'),
                document.getElementById('waveCanvas'),
            ),
        ),
    );
    // ------------------------------------------------------------ script block 8
    cleanups.push(
        run('swarm', () => initVideoSwarm(document.querySelector('.oc-icon'))),
    );
    // ------------------------------------------------------------ script block 9
    cleanups.push(
        run('glow', () => initLogoGlow(document.querySelector('.oc-icon'))),
    );
    // ------------------------------------------------------------ script block 10
    // after initWaveBackground, so each frame the waves are drawn before they are copied
    cleanups.push(
        run('story', () =>
            initBrandStory(
                document.querySelector('.oc-icon'),
                document.getElementById('waveCanvas'),
            ),
        ),
    );
    // ------------------------------------------------------------ script block 11
    cleanups.push(
        run('sprout', () =>
            initSproutReveal(
                document.querySelector('.oc-icon'),
                // (a phone gets a smaller copy of the same clip: 0.7 MB instead of 2.9 MB, 960 px wide)
                PHONE ? '/new-home/sprout-m.mp4' : '/new-home/sprout.mp4',
            ),
        ),
    );
    // ------------------------------------------------------------ script block 13

    cleanups.push(
        run('start', () => initStartLink(document.getElementById('startNow'))),
    );
    cleanups.push(
        run('cue', () =>
            initScrollCue(
                document.getElementById('scrollCue'),
                document.querySelector('.oc-icon'),
            ),
        ),
    );

    cleanups.push(run('fps', () => initFrameCounter()));

    // a phone the weak-phone checks missed but that still drops frames is switched to the light version (lite.js)
    if (!LITE) cleanups.push(run('frame rate', () => watchFrameRate()));

    return () => {
        for (const stop of cleanups.reverse()) {
            try {
                if (typeof stop === 'function') stop();
            } catch (error) {
                console.error(error);
            }
        }
    };
}
