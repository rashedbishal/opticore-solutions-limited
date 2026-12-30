/* eslint-disable */
// @ts-nocheck
// Values the new home's parts share. startNewHome() makes them afresh on every start, through beginStart();
// the parts import them as live bindings, so they always see this start's values (as when everything shared one scope).

import { resetClipPool } from './clipPool.js';
import { isWeakPhone } from './lite.js';

/** what to undo when the page goes away (each part's cleanup; the reels add one of their own) */
export let cleanups = [];
// Phones (a touch screen, small): the big full-screen layers are drawn at a lower resolution (pixel ratio 1.5
// instead of up to 2), which cuts the graphics memory they need; desktops are not touched.
export let PHONE = false;
// Reduce Motion (the system setting): read once per start. Only visitors who have it on get the calmer page; for
// everyone else every part runs exactly as before. The same rule as the CMS: nothing springs, grows or squashes,
// light still answers, the waves drift slowly, things that open or arrive are simply there.
export let REDUCE = false;

/** A weak phone: the light version of the page (lite.js). */
export let LITE = false;
// The videos from the CMS (Website > Home videos): the reels' list and the swarm's list, each video with its address,
// a title and a description (a plain address is accepted too). An empty list makes that part play the built-in clips.
export let VIDEOS = { reels: [], swarm: [] };

const normalize = (list) =>
    (Array.isArray(list) ? list : [])
        .map((v) =>
            typeof v === 'string'
                ? {
                      url: v,
                      title: '',
                      description: '',
                      kind: 'video',
                      category: null,
                  }
                : {
                      url: v && v.url,
                      title: (v && v.title) || '',
                      description: (v && v.description) || '',
                      // (a swarm item: a video or an image, and the slug of its category)
                      kind: v && v.kind === 'image' ? 'image' : 'video',
                      category: (v && v.category) || null,
                  },
        )
        .filter((v) => v.url);

// The CMS's categories for the home page's service buttons (active, with an icon, in the CMS order): each with its
// slug, name and its Lucide icon as SVG markup. Empty: the service buttons are the built-in six.
export let SERVICE_BUTTONS = [];

// The category the visitor has selected on the service buttons (its slug; null with the built-in buttons). The swarm shows
// the content of the selected category: tiles already on screen stay, the tiles that come in next are the category's.
export let SELECTED_CATEGORY = null;

/** Selects a category (a click on its button): the buttons and the swarm follow through the opticore:category event. */
export function selectCategory(slug) {
    if (slug === SELECTED_CATEGORY) return;
    SELECTED_CATEGORY = slug;
    document.dispatchEvent(
        new CustomEvent('opticore:category', { detail: { category: slug } }),
    );
}

// The brands' logos from the CMS (Admin > Brands), newest first: each with its name and the address of its WebP.
// Empty: the strip under "friends" shows nothing.
export let BRAND_LOGOS = [];

// The logo strip is a grid of LOGO_COLS columns; the page was timed for LOGO_BASE_ROWS rows. Each row beyond that
// lengthens the scroll by LOGO_FRAMES_PER_ROW frames, so the logos rise at the pace they always had.
export const LOGO_COLS = 4;
export const LOGO_BASE_ROWS = 5;
export const LOGO_FRAMES_PER_ROW = 18;
/** The frames every part after the logos is moved on by, for this start's number of logos (0 for 20 or fewer). */
export let LOGO_EXTRA_FRAMES = 0;

// The Clients Success cards from the CMS (Admin > Testimonials, active ones in the CMS order): company, description, name and
// role. Empty: the whole section is left out. With 3 or more cards the scroll moves them along, one after another
// (CLIENT_CARD_FRAMES for them); with 1 or 2 they simply stand side by side.
export let CLIENT_CASES = [];
export const CLIENT_FRAMES_PER_CARD = 20;
export let CLIENT_CARD_FRAMES = 0;

// The Clients Success section is switched off (the project lead's order, 2026-12-29): after "Make your sales grow"
// the page starts again from the top. Set this to true to bring the section back (the CMS cards are kept).
export const SHOW_CLIENTS_SECTION = false;

export function beginStart(videos, services, brands, testimonials) {
    cleanups = [];
    CLIENT_CASES = SHOW_CLIENTS_SECTION
        ? (Array.isArray(testimonials) ? testimonials : []).filter(
              (t) => t && t.description,
          )
        : [];
    CLIENT_CARD_FRAMES =
        CLIENT_CASES.length >= 3
            ? (CLIENT_CASES.length - 1) * CLIENT_FRAMES_PER_CARD
            : 0;
    BRAND_LOGOS = (Array.isArray(brands) ? brands : []).filter(
        (b) => b && b.logo,
    );
    LOGO_EXTRA_FRAMES =
        Math.max(
            0,
            Math.ceil(BRAND_LOGOS.length / LOGO_COLS) - LOGO_BASE_ROWS,
        ) * LOGO_FRAMES_PER_ROW;
    SERVICE_BUTTONS = Array.isArray(services) ? services : [];
    VIDEOS = {
        reels: normalize(videos && videos.reels),
        swarm: normalize(videos && videos.swarm),
    };
    REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
    PHONE =
        matchMedia('(pointer: coarse)').matches &&
        Math.min(innerWidth, innerHeight) <= 820;
    LITE = isWeakPhone();
    document.documentElement.classList.toggle('oc-lite', LITE);
    resetClipPool();
    // At the start the first category (CMS order, sort order 0 first) is selected; if it has no swarm content, the next
    // one that has some, and so on. With none of them having any, the first.
    const withContent = new Set(VIDEOS.swarm.map((v) => v.category));
    const buttons = SERVICE_BUTTONS.filter((b) => b && b.slug);
    SELECTED_CATEGORY = buttons.length
        ? (buttons.find((b) => withContent.has(b.slug)) || buttons[0]).slug
        : null;

    return cleanups;
}

/**
 * Weak phones: true while the logo, the swarm and the ball cannot be seen, so that they are not drawn: under the
 * purple circle (frame 245 on), and after the curve has swept the screen clear (frame 545 on). In between, while the
 * curve rises over the purple, they are still behind it.
 */
export const underCover = (f) =>
    LITE &&
    ((f >= 246 && f < 525 + LOGO_EXTRA_FRAMES) || f >= 545 + LOGO_EXTRA_FRAMES);
