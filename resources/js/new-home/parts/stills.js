// Weak phones: one still picture of each clip or image, taken once, one after another, soon after the opening; the
// video is then let go of. No video plays while the page is scrolled (starting several at once, each time a part
// came back, was what stalled the scroll).

import { VIDEOS } from '../shared.js';

const WIDTH = 480; // (enough for a tile or a reel panel on a phone)
const cache = new Map();
let queue = Promise.resolve();

function shrunk(source, width, height) {
    const scale = Math.min(1, WIDTH / width);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    canvas
        .getContext('2d')
        .drawImage(source, 0, 0, canvas.width, canvas.height);

    return canvas;
}

function fromImage(url) {
    return new Promise((resolve) => {
        const image = new Image();
        image.crossOrigin = 'anonymous';
        image.onload = () =>
            resolve(shrunk(image, image.naturalWidth, image.naturalHeight));
        image.onerror = () => resolve(null);
        image.src = url;
    });
}

function fromVideo(url) {
    return new Promise((resolve) => {
        const video = document.createElement('video');
        Object.assign(video, {
            muted: true,
            playsInline: true,
            preload: 'auto',
            crossOrigin: 'anonymous',
        });
        let done = false;
        const finish = () => {
            if (done) {
                return;
            }

            done = true;
            clearTimeout(timer);
            const picture = video.videoWidth
                ? shrunk(video, video.videoWidth, video.videoHeight)
                : null;
            video.pause();
            video.removeAttribute('src');
            video.load();
            resolve(picture);
        };
        const timer = setTimeout(finish, 6000);
        video.addEventListener('error', finish);
        // (some phones have a picture only once it has begun to play)
        video.addEventListener('timeupdate', finish);
        video.addEventListener('loadeddata', () => {
            video.play().catch(finish);
        });
        video.src = url;
    });
}

/**
 * A small picture of a clip, so the phone need not download the whole clip just to take one frame of it (the built-in
 * clips were 4 to 7 MB of video on every first visit): the poster the CMS made when it converted the video, or, for a
 * built-in clip, its still (public/new-home/clips/<id>.webp, 480 px wide).
 */
function posterOf({ url, poster }) {
    if (poster) {
        return poster;
    }

    const builtIn = /^\/new-home\/clips\/(\d+)\.mp4$/.exec(url || '');

    return builtIn ? `/new-home/clips/${builtIn[1]}.webp` : null;
}

function still(item) {
    const { url, kind } = item;

    if (!cache.has(url)) {
        const poster = kind === 'image' ? null : posterOf(item);
        const taken = queue.then(() =>
            kind === 'image'
                ? fromImage(url)
                : poster
                  ? fromImage(poster).then(
                        (picture) => picture || fromVideo(url),
                    )
                  : fromVideo(url),
        );
        queue = taken;
        cache.set(url, taken);
    }

    return cache.get(url);
}

/** The addresses of a pool's built-in clips (see clipPool.js), without starting any of them. */
export const clipItems = (pool) =>
    pool.videos.map((video) => ({
        url: video.dataset.src,
        kind: 'video',
        poster:
            [...VIDEOS.reels, ...VIDEOS.swarm].find(
                (v) => v.url === video.dataset.src,
            )?.poster || null,
    }));

/**
 * The stills of these items, after the opening; `done` gets them all (null where one could not be read), and `each`,
 * if given, each one as soon as it is there.
 */
export function takeStills(items, done, each) {
    let stopped = false;
    const timer = setTimeout(() => {
        const taken = items.map((item, i) =>
            still(item).then((picture) => {
                if (!stopped && picture) {
                    each?.(i, picture);
                }

                return picture;
            }),
        );
        Promise.all(taken).then((pictures) => {
            if (!stopped) {
                done(pictures);
            }
        });
    }, 3500);

    return () => {
        stopped = true;
        clearTimeout(timer);
    };
}
