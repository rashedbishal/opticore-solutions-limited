/* eslint-disable */
// @ts-nocheck
// The swarm's players when the CMS has swarm items (Website > Home videos > Swarm): videos and images, each in a
// category. Used by initVideoSwarm only; the reels and the built-in clips keep ocClipPool.
//
// The graphics read at most 8 textures, so there are at most 8 players ("slots"). A slot holds one item (a video or an
// image) and is only ever given another item while no tile uses it, so what is on screen never changes or flickers.
// Choosing a category changes what the tiles that come in NEXT show: they pick only from slots holding that category's
// items. When another category has content, one slot is kept in reserve (no tile uses it), so a choice can load the new category at once instead of
// waiting for a slot to come free; as the old tiles drift off the left, their slots are filled with more of the new
// category's items, and with more items than slots the others roll in over time (the CMS order).

import { holdStill } from './lite.js';
import { LITE, SELECTED_CATEGORY, SERVICE_BUTTONS, VIDEOS } from './shared.js';

const MAX_SLOTS = 8;
const ROLL_AFTER = 8000; // ms an item stays in a free slot before the next one may take its place

export function createSwarmPool() {
    const items = VIDEOS.swarm;
    const SLOTS = Math.min(MAX_SLOTS, items.length);
    // With the built-in service buttons (no CMS categories) there is nothing to select: all items count.
    // (the swarm no longer follows the category buttons: every item counts, shown in random order)
    const byCategory = false;
    let effective = SELECTED_CATEGORY; // the category whose content new tiles show
    let active = false;
    let loaded = false;
    let gate = false; // a switch is waiting for its first item to load: no new tiles until then
    let reserve = -1;
    // A slot is only kept in reserve when there is another category's content to switch to: with all the content in one
    // category (or the built-in buttons) every slot shows the category's items.
    const needReserve = (list) =>
        byCategory && SLOTS > 1 && items.length > list.length;
    const targetFor = (list) =>
        Math.min(SLOTS - (needReserve(list) ? 1 : 0), list.length);
    const now = () => performance.now();

    const listOf = (slug) =>
        items
            .map((_, i) => i)
            .filter((i) => !byCategory || items[i].category === slug);

    const slots = Array.from({ length: SLOTS }, () => {
        const video = document.createElement('video');
        Object.assign(video, {
            muted: true,
            loop: true,
            playsInline: true,
            preload: 'none',
            crossOrigin: 'anonymous',
        });
        video.setAttribute('muted', '');
        video.setAttribute('playsinline', '');
        if (LITE) holdStill(video);
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.decoding = 'async';
        const slot = {
            video,
            img,
            el: video,
            item: -1,
            ready: false,
            assignedAt: 0,
            onFresh: null,
        };
        const fresh = (el) => {
            if (slot.el !== el) return; // (a stale event from the element the slot is not using now)
            slot.ready = true;
            if (slot.onFresh) slot.onFresh();
        };
        video.addEventListener('loadeddata', () => fresh(video));
        img.addEventListener('load', () => fresh(img));
        return slot;
    });

    const assign = (index, itemIndex) => {
        const slot = slots[index];
        const item = items[itemIndex];
        slot.item = itemIndex;
        slot.ready = false;
        slot.assignedAt = now();
        if (item.kind === 'image') {
            slot.video.pause();
            slot.video.removeAttribute('src');
            slot.el = slot.img;
            slot.img.src = item.url;
        } else {
            slot.el = slot.video;
            slot.video.preload = 'auto';
            slot.video.src = item.url; // (the player's last picture stays in its texture until the new one has one)
            if (active) slot.video.play().catch(() => {});
        }
    };

    const matching = (list, index) => list.includes(slots[index].item);

    /** Slots a new tile may use: holding the category's items and ready, never the reserve. */
    const candidates = (list, includeUnready) =>
        slots
            .map((_, i) => i)
            .filter(
                (i) =>
                    i !== reserve &&
                    matching(list, i) &&
                    (includeUnready || slots[i].ready),
            );

    /** Looks after the slots: call it every frame with the set of slots the tiles on screen use. */
    const service = (used) => {
        if (!loaded) return;
        const list = listOf(effective);
        if (list.length === 0) return;
        const held = new Set(slots.map((s) => s.item));
        const unheld = () => list.filter((i) => !held.has(i));
        const take = (index) => {
            const next = unheld()[0];
            if (next === undefined) return false;
            held.delete(slots[index].item);
            assign(index, next);
            held.add(next);
            return true;
        };
        const pickReserve = (except) => {
            // (a free slot that does not hold the category being shown: one that does is for the tiles)
            reserve = slots.findIndex(
                (_, i) => i !== except && !used.has(i) && !matching(list, i),
            );
        };

        // the reserve must be a slot no tile uses (tiles never pick it)
        if (!needReserve(list)) reserve = -1;
        else if (reserve === -1 || used.has(reserve) || matching(list, reserve))
            pickReserve(-1);

        // a choice is waiting: nothing usable holds the category yet, so the reserve loads its first item at once
        const usable = candidates(list, false).length > 0;
        if (!usable && candidates(list, true).length === 0 && reserve !== -1) {
            const at = reserve;
            if (take(at)) pickReserve(at);
        }

        // more of the category's items into slots no tile uses any more
        const target = targetFor(list);
        let have = candidates(list, true).length;
        slots.forEach((slot, i) => {
            if (
                have >= target ||
                i === reserve ||
                used.has(i) ||
                matching(list, i)
            )
                return;
            if (take(i)) have++;
        });

        // with more items than slots, the others roll in, in the CMS order
        if (list.length > target) {
            slots.forEach((slot, i) => {
                if (i === reserve || used.has(i) || !matching(list, i)) return;
                if (now() - slot.assignedAt < ROLL_AFTER) return;
                take(i);
            });
        }

        if (gate && candidates(list, false).length > 0) gate = false;
    };

    return {
        slots,
        rolling: true,
        load() {
            if (loaded) return;
            loaded = true;
            const list = listOf(effective);
            reserve = needReserve(list) ? SLOTS - 1 : -1;
            const target = targetFor(list);
            list.slice(0, target).forEach((itemIndex, i) =>
                assign(i, itemIndex),
            );
        },
        use(_key, on) {
            if (on) this.load();
            active = on;
            slots.forEach((slot) => {
                if (slot.el !== slot.video || !slot.video.getAttribute('src'))
                    return;
                if (on) slot.video.play().catch(() => {});
                else slot.video.pause();
            });
        },
        /** The visitor chose a category: the tiles that come in next show its content (one without content changes nothing). */
        select(slug) {
            if (!byCategory || slug === effective || listOf(slug).length === 0)
                return;
            effective = slug;
            gate = true;
        },
        service,
        candidates: (includeUnready) =>
            candidates(listOf(effective), includeUnready),
        /** False while a choice waits for its first item to load: no new tiles are added until it has. */
        canAdd: () => !gate || candidates(listOf(effective), false).length > 0,
    };
}
