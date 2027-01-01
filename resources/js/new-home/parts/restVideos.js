// Mid-range phones (lite.js): while the scroll rests, real videos play over some of the still tiles of the mosaic
// (stillSwarm.js). They are plain <video> elements in a layer that drifts with the mosaic, so the phone's own
// compositor draws them and nothing is copied. As soon as the page is scrolled they are paused and taken away.

const PLAYERS = 3; // (each playing video costs several frames a second on these phones)
const REST_AFTER = 300; // ms without scroll movement
const CHECK = 600; // ms between looks for tiles that have drifted out of sight

export function createRestVideos(canvas, mosaic) {
    const layer = document.createElement('div');
    layer.className = 'oc-swarm-videos';
    layer.setAttribute('aria-hidden', 'true');
    layer.style.cssText =
        'position:absolute;left:0;top:0;height:100%;pointer-events:none;display:none;';
    canvas.after(layer);

    const players = Array.from({ length: PLAYERS }, () => {
        const video = document.createElement('video');
        Object.assign(video, {
            muted: true,
            loop: true,
            playsInline: true,
            preload: 'auto',
            crossOrigin: 'anonymous',
        });
        video.setAttribute('muted', '');
        video.setAttribute('playsinline', '');
        video.style.cssText =
            'position:absolute;object-fit:cover;opacity:0;transition:opacity .3s;';
        video.addEventListener('playing', () => (video.style.opacity = '1'));
        layer.append(video);

        return { video, tile: null };
    });

    let shown = false,
        resting = true,
        lastFrame = null,
        restTimer = 0,
        checkTimer = 0,
        slide = null;

    // how far the mosaic has slid, in px
    function offset({ drift, period }) {
        if (!drift) {
            return 0;
        }

        const length = drift.effect.getTiming().duration;

        return (((drift.currentTime || 0) % length) / length) * period;
    }

    // which of the two copies of a tile is on screen now, if either
    function place(tile, scene, slid) {
        for (const x of [tile.x, tile.x + scene.period]) {
            const left = x - slid;
            const seen =
                Math.min(left + tile.w, scene.width) - Math.max(left, 0);
            const tall =
                Math.min(tile.y + tile.h, scene.height) - Math.max(tile.y, 0);

            if (seen > tile.w * 0.4 && tall > tile.h * 0.4) {
                return { x, area: seen * tall };
            }
        }

        return null;
    }

    function free(player) {
        player.tile = null;
        player.video.pause();
        player.video.style.opacity = '0';
    }

    function arrange() {
        const scene = mosaic();
        const slid = offset(scene);

        players.forEach((player) => {
            const at = player.tile && place(player.tile, scene, slid);

            if (!at) {
                if (player.tile) {
                    free(player);
                }
            } else {
                player.video.style.left = `${at.x}px`;
            }
        });

        const taken = new Set(players.map((p) => p.tile));
        const clips = new Set(
            players.filter((p) => p.tile).map((p) => p.tile.clip),
        );
        const wanted = scene.tiles
            .filter(
                (tile) =>
                    !taken.has(tile) &&
                    scene.items[tile.clip]?.kind !== 'image',
            )
            .map((tile) => ({ tile, at: place(tile, scene, slid) }))
            .filter((found) => found.at)
            .sort((a, b) => b.at.area - a.at.area);

        for (const player of players) {
            if (player.tile) {
                continue;
            }

            // (a clip that is not playing yet, before one shown twice)
            const index = Math.max(
                wanted.findIndex((found) => !clips.has(found.tile.clip)),
                0,
            );
            const [found] = wanted.splice(index, 1);

            if (!found) {
                break;
            }

            const { tile, at } = found;
            player.tile = tile;
            clips.add(tile.clip);
            Object.assign(player.video.style, {
                left: `${at.x}px`,
                top: `${tile.y}px`,
                width: `${tile.w}px`,
                height: `${tile.h}px`,
                borderRadius: `${tile.radius}px`,
            });
            const { url } = scene.items[tile.clip];

            if (player.video.getAttribute('src') !== url) {
                player.video.src = url;
            }

            player.video
                .play()
                .then(() => (player.video.style.opacity = '1'))
                .catch(() => {});
        }
    }

    function start() {
        const scene = mosaic();

        if (!shown || !resting || !scene.tiles.length) {
            return;
        }

        layer.style.display = '';

        // the same drift as the picture's, from the same moment of it
        if (scene.drift && !slide) {
            slide = layer.animate(
                scene.drift.effect.getKeyframes(),
                scene.drift.effect.getTiming(),
            );
        }

        if (slide) {
            slide.currentTime = scene.drift.currentTime;
        }

        arrange();
        // (the players that kept their tile go on from where they were)
        players.forEach((player) => {
            if (player.tile) {
                player.video.play().catch(() => {});
            }
        });
        clearInterval(checkTimer);
        checkTimer = setInterval(arrange, CHECK);
    }

    function stop() {
        clearInterval(checkTimer);
        layer.style.display = 'none';
        players.forEach((player) => player.video.pause());
    }

    return {
        /** The scroll stands at this frame. */
        scrolled(frame) {
            if (lastFrame !== null && Math.abs(frame - lastFrame) < 0.2) {
                return;
            }

            lastFrame = frame;

            if (resting) {
                stop();
            }

            resting = false;
            clearTimeout(restTimer);
            restTimer = setTimeout(() => {
                resting = true;
                start();
            }, REST_AFTER);
        },
        /** Whether the mosaic itself can be seen. */
        visible(value) {
            if (value === shown) {
                return;
            }

            shown = value;

            if (shown) {
                start();
            } else {
                stop();
            }
        },
        /** The mosaic was put together again: its tiles and its drift are new ones. */
        reset() {
            slide?.cancel();
            slide = null;
            players.forEach(free);
            start();
        },
        destroy() {
            clearTimeout(restTimer);
            stop();
            slide?.cancel();
            players.forEach(({ video }) => {
                video.removeAttribute('src');
                video.load();
            });
            layer.remove();
        },
    };
}
