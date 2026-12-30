/* eslint-disable */
// @ts-nocheck
// Shared by the reels and the video swarm (see engine.js, which starts the parts in order). Moved here unchanged from the single
// engine.js; behaviour, numbers and shaders are exactly as before.

import { holdStill } from './lite.js';
import { LITE, VIDEOS } from './shared.js';

/**
 * The sample video clips, shared by the reels and the video swarm so each clip is decoded only once.
 * Free stock from Mixkit, small 360p files; self-hosted copies in public/new-home/clips (same origin, so WebGL can use them). Each user says
 * when it needs them (use(key, on)); they play while anyone does, and pause when no one does.
 */
const BUILT_IN = [1164, 1610, 2119, 3134, 4883, 5016, 9816, 34563].map(
    (id) => `/new-home/clips/${id}.mp4`,
);

export function ocClipPool(list) {
    // each list from the CMS has its own pool; a part whose list is empty shares the built-in clips' pool
    const key = list && VIDEOS[list] && VIDEOS[list].length ? list : 'default';
    ocClipPool.pools = ocClipPool.pools || {};
    if (ocClipPool.pools[key]) return ocClipPool.pools[key];
    const INFO = key !== 'default' ? VIDEOS[key] : null; // (title and description of each video: the CMS's)
    const SOURCES =
        key !== 'default' ? VIDEOS[key].map((v) => v.url) : BUILT_IN;
    // The graphics read at most 8 videos at once, so at most 8 players exist. With more videos than that, the players
    // take turns: roll(slot) gives a player the next video in the list (see initLogoReels and initVideoSwarm).
    const SLOTS = Math.min(SOURCES.length, 8);
    const videos = SOURCES.slice(0, SLOTS).map((src) => {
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
        video.preload = 'none'; // (the clips are fetched by load(), once the scroll is close to needing them)
        video.dataset.src = src;
        if (LITE) holdStill(video);
        return video;
    });
    // A CMS video that cannot be loaded (its file missing on this server, a 403 or 404, a format the browser cannot
    // play) would leave its panel empty with its caption showing over nothing: that player plays a built-in clip
    // instead, and its caption stays hidden. With working files nothing changes.
    const fallen = videos.map(() => false);
    if (key !== 'default')
        videos.forEach((video, slot) =>
            video.addEventListener('error', () => {
                if (fallen[slot] || !video.getAttribute('src')) return;
                fallen[slot] = true;
                video.src = BUILT_IN[slot % BUILT_IN.length];
                if (users.size > 0) video.play().catch(() => {});
            }),
        );
    const users = new Set();
    let loaded = false;
    const slotVideo = videos.map((_, i) => i); // which video each player has now (an index into SOURCES)
    let cursor = SLOTS; // the next video to roll in
    const roll = (slot) => {
        if (SOURCES.length <= SLOTS || !loaded) return false;
        let next = cursor % SOURCES.length,
            tries = 0;
        while (slotVideo.includes(next) && tries++ < SOURCES.length)
            next = (next + 1) % SOURCES.length;
        cursor = next + 1;
        slotVideo[slot] = next;
        fallen[slot] = false;
        const video = videos[slot];
        video.src = SOURCES[next]; // (the player's last picture stays in its texture until the new one has one)
        if (users.size > 0) video.play().catch(() => {});
        return true;
    };
    const load = () => {
        if (loaded) return;
        loaded = true;
        videos.forEach((v) => {
            v.preload = 'auto';
            v.src = v.dataset.src;
            if (users.size > 0) v.play().catch(() => {});
        });
    };
    const use = (key, on) => {
        if (on) load();
        const was = users.size > 0;
        if (on) users.add(key);
        else users.delete(key);
        const now = users.size > 0;
        if (now !== was)
            videos.forEach((v) => {
                if (now) v.play().catch(() => {});
                else v.pause();
            });
    };
    return (ocClipPool.pools[key] = {
        videos,
        use,
        load,
        roll,
        rolling: SOURCES.length > SLOTS,
        active: () => users.size > 0,
        videoAt: (slot) => slotVideo[slot], // which video (index in the list) a player has now
        info: (slot) =>
            INFO && !fallen[slot] ? INFO[slotVideo[slot]] || null : null,
    });
}

/** Fresh pools for every start of the page (the pools used to live on a function made anew each start). */
export function resetClipPool() {
    delete ocClipPool.pools;
}
