/* eslint-disable */
// @ts-nocheck
// Values the new home's parts share. startNewHome() makes them afresh on every start, through beginStart();
// the parts import them as live bindings, so they always see this start's values (as when everything shared one scope).

import { resetClipPool } from './clipPool.js';

/** what to undo when the page goes away (each part's cleanup; the reels add one of their own) */
export let cleanups = [];
// Phones (a touch screen, small): the big full-screen layers are drawn at a lower resolution (pixel ratio 1.5
// instead of up to 2), which cuts the graphics memory they need; desktops are not touched.
export let PHONE = false;
// Reduce Motion (the system setting): read once per start. Only visitors who have it on get the calmer page; for
// everyone else every part runs exactly as before. The same rule as the CMS: nothing springs, grows or squashes,
// light still answers, the waves drift slowly, things that open or arrive are simply there.
export let REDUCE = false;
// The videos from the CMS (Website > Home videos): the reels' list and the swarm's list, each video with its address,
// a title and a description (a plain address is accepted too). An empty list makes that part play the built-in clips.
export let VIDEOS = { reels: [], swarm: [] };

const normalize = (list) =>
    (Array.isArray(list) ? list : [])
        .map((v) =>
            typeof v === 'string'
                ? { url: v, title: '', description: '' }
                : {
                      url: v && v.url,
                      title: (v && v.title) || '',
                      description: (v && v.description) || '',
                  },
        )
        .filter((v) => v.url);

// The CMS's categories for the home page's service buttons (active, with an icon, in the CMS order): each with its
// slug, name and its Lucide icon as SVG markup. Empty: the service buttons are the built-in six.
export let SERVICE_BUTTONS = [];

export function beginStart(videos, services) {
    cleanups = [];
    SERVICE_BUTTONS = Array.isArray(services) ? services : [];
    VIDEOS = {
        reels: normalize(videos && videos.reels),
        swarm: normalize(videos && videos.swarm),
    };
    REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
    PHONE =
        matchMedia('(pointer: coarse)').matches &&
        Math.min(innerWidth, innerHeight) <= 820;
    resetClipPool();

    return cleanups;
}
