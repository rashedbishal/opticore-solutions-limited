// Mid-range phones (lite.js): what lightReels.js does not have. While the scroll rests, up to three of the panels on
// screen show their video, painted into the band a few times a second; when the page is scrolled the videos pause and
// the panels keep their last picture. A touch on a panel stops the turning, leaves only that video playing and shows
// its title and description, until a touch elsewhere (as in logoReels.js).

import { createReelCaption } from './reelCaption.js';

const PLAYERS = 3; // (each playing video costs several frames a second on these phones)
const REST_AFTER = 300; // ms without scroll movement
const PAINT_EVERY = 66; // ms

export function createRestReels(pool, count, repaint) {
    const caption = createReelCaption(document.getElementById('startNow'));
    const page = document.querySelector('.oc-caption')?.closest('main');
    let geo = null, // where the band is on screen
        pinned = -1,
        restedSince = 0,
        lastFrame = null,
        painted = 0,
        playing = '';

    const clipOf = (panel) => panel % count;

    // the panel at a point of the page, or -1
    function panelAt(x, y) {
        const dx = x - geo.x,
            dy = y - geo.y;

        if (
            Math.hypot(dx, dy) > geo.r ||
            Math.hypot(x - geo.hole[0], y - geo.hole[1]) < geo.holeR ||
            Math.hypot(x - geo.crescent[0], y - geo.crescent[1]) < geo.crescentR
        ) {
            return -1;
        }

        const turn = Math.PI * 2;
        const back = (((geo.head - Math.atan2(-dy, dx)) % turn) + turn) % turn;

        return back > geo.length ? -1 : Math.floor(back / (turn / 8)) % 8;
    }

    // the panels on screen, the ones showing most first
    function onScreen() {
        const width = page?.clientWidth ?? innerWidth,
            height = page?.clientHeight ?? innerHeight,
            seen = new Array(8).fill(0);

        for (let x = 20; x < width; x += 40) {
            for (let y = 20; y < height; y += 40) {
                const panel = panelAt(x, y);

                if (panel >= 0) {
                    seen[panel]++;
                }
            }
        }

        return seen
            .map((area, panel) => ({ panel, area }))
            .filter((found) => found.area > 2)
            .sort((a, b) => b.area - a.area)
            .map((found) => found.panel);
    }

    function play(clips) {
        const key = clips.join();

        if (key === playing) {
            return;
        }

        playing = key;

        if (clips.length) {
            pool.load();
        }

        pool.videos.forEach((video, i) => {
            if (clips.includes(i)) {
                video.play().catch(() => {});
            } else if (!video.paused) {
                video.pause();
            }
        });
    }

    const onDown = (event) => {
        if (
            !geo ||
            event.target.closest?.(
                'button, a, input, select, textarea, #serviceModal, .oc-svc',
            )
        ) {
            pinned = -1;

            return;
        }

        const box = page.getBoundingClientRect();
        pinned = panelAt(event.clientX - box.left, event.clientY - box.top);
    };
    document.addEventListener('pointerdown', onDown, { passive: true });

    return {
        /** Whether a touched panel holds the band still. */
        get held() {
            return pinned >= 0;
        },
        /** Every frame: the scroll's frame, and where the band is (null when it cannot be seen). */
        update(frame, next) {
            const now = performance.now();
            geo = next;

            if (lastFrame === null || Math.abs(frame - lastFrame) >= 0.2) {
                lastFrame = frame;
                restedSince = now;
            }

            if (!geo) {
                pinned = -1;
            }

            const text = pinned >= 0 ? pool.info(clipOf(pinned)) : null;
            caption.set(
                text && (text.title || text.description) ? clipOf(pinned) : -1,
                text,
            );

            if (!geo || now - restedSince < REST_AFTER) {
                play([]);

                return;
            }

            if (now - painted < PAINT_EVERY) {
                return;
            }

            painted = now;
            const panels = pinned >= 0 ? [pinned] : onScreen();
            const clips = [...new Set(panels.map(clipOf))].slice(0, PLAYERS);
            play(clips);

            // every panel showing one of the playing clips takes its picture (the clips repeat round the band)
            const drawn = [];

            for (let panel = 0; panel < 8; panel++) {
                const video = pool.videos[clipOf(panel)];

                if (
                    clips.includes(clipOf(panel)) &&
                    video.readyState >= 2 &&
                    !video.paused
                ) {
                    drawn.push([panel, video]);
                }
            }

            repaint(drawn);
        },
        /** The band is covered: nothing plays. */
        stop() {
            geo = null;
            restedSince = performance.now();
            play([]);
        },
        destroy() {
            play([]);
            document.removeEventListener('pointerdown', onDown);
            caption.destroy();
        },
    };
}
