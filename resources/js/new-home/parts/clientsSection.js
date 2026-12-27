/* eslint-disable */
// @ts-nocheck
// Part of the new home (see engine.js, which starts the parts in order). Moved here unchanged from the single
// engine.js; behaviour, numbers and shaders are exactly as before.

import {
    LOGO_EXTRA_FRAMES,
    CLIENT_CASES,
    CLIENT_CARD_FRAMES,
} from '../shared.js';

// ---- Clients Success, after the user's sample: after the sprout view, scrolling on (frames 605-665, about 6 notches)
// raises this white section from the bottom while the plant video moves up with it, as one page scrolling. A row of
// cards (the sample's 4, looping) with the counter and round arrows; hovering a card fills it with deep blue from the
// bottom (its text turns white) and it drains back down on leaving; the normal mouse pointer stays (the user's
// choice). On phones one card at a time, swiped (or the arrows); a tap shows the blue briefly. Start Now stays
// on top, untouched, and its glass and the modal's draw this section (window.ocDrawClients). All the user's choices.
export function initClientsSection(icon) {
    const hero = icon && icon.closest('.oc-hero'),
        page = hero && hero.parentElement;
    const start = document.getElementById('startNow');
    if (!page || !start || !CLIENT_CASES.length) return () => {}; // (no testimonials: no section)
    const X = LOGO_EXTRA_FRAMES; // (moved on with more than 20 logos, see shared.js)
    const RISE = [605 + X, 665 + X],
        CARDS = [665 + X, 665 + X + CLIENT_CARD_FRAMES], // (in place: the scroll moves the cards along, card 1 to the last; none with fewer than 3)
        LEAVE = [CARDS[1], CARDS[1] + 60]; // (then the next scroll carries it up and away)
    // the cards, from the CMS (Admin > Testimonials): the company, the description, then the person's name and role
    const CASES = CLIENT_CASES;
    // (with 1 or 2 cards they just stand side by side: no copies, no arrows; on a phone, where one card shows at a time,
    // two cards can still be swiped between)
    const LOOP =
        CASES.length >= 3 ||
        (CASES.length === 2 &&
            matchMedia('(max-width: 760px), (orientation: portrait)').matches);
    const N = CASES.length;
    const el = (tag, cls, html) => {
        const e = document.createElement(tag);
        if (cls) e.className = cls;
        if (html != null) e.innerHTML = html;
        return e;
    };
    const root = el('section', 'oc-clients');
    root.setAttribute('aria-label', 'Clients Success');
    const head = el('div', 'cs-head');
    const title = el(
        'h2',
        'cs-title',
        '<span class="c1">Clients</span> <span class="c2">Success</span>',
    );
    const nav = el('div', 'cs-nav');
    const count = el(
        'div',
        'cs-count',
        '<b>01</b> <span>/' + String(N).padStart(2, '0') + '</span>',
    );
    count.setAttribute('aria-live', 'polite');
    const arrow = (dir, label) => {
        const b = el(
            'button',
            'cs-arrow',
            `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${dir < 0 ? '<path d="M20 12H4M10 6l-6 6 6 6"/>' : '<path d="M4 12h16M14 6l6 6-6 6"/>'}</svg>`,
        );
        b.type = 'button';
        b.setAttribute('aria-label', label);
        return b;
    };
    const prev = arrow(-1, 'Previous case'),
        next = arrow(1, 'Next case');
    nav.append(count, prev, next);
    head.append(title);
    if (LOOP) head.append(nav);
    const rule = el('div', 'cs-rule'),
        rail = el('div', 'cs-rail'),
        track = el('div', 'cs-track');
    // three copies of the cards, so the row can loop round seamlessly (one copy when there are only one or two)
    const cards = [];
    const esc = (t) =>
        String(t).replace(
            /[&<>"]/g,
            (ch) =>
                ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch],
        );
    for (let copy = 0; copy < (LOOP ? 3 : 1); copy++)
        CASES.forEach((item, i) => {
            const c = el('div', 'cs-card');
            c.setAttribute('role', 'link');
            c.tabIndex = copy === (LOOP ? 1 : 0) ? 0 : -1;
            if (LOOP && copy !== 1) c.setAttribute('aria-hidden', 'true');
            c.setAttribute(
                'aria-label',
                `${item.company}: ${item.description} — ${item.name}, ${item.role}`,
            );
            c.dataset.case = i;
            const inner = el('div', 'cs-in');
            inner.append(
                el('div', 'cs-label', esc(item.company)),
                el(
                    'div',
                    'cs-name' + (item.description.length > 80 ? ' long' : ''),
                    `<span>${esc(item.description)}</span>`,
                ),
                el(
                    'div',
                    'cs-person',
                    `<span class="cs-pname">${esc(item.name)}</span><span class="cs-prole">${esc(item.role)}</span>`,
                ),
            );
            c.append(el('div', 'cs-fill'), inner);
            track.appendChild(c);
            cards.push(c);
        });
    rail.appendChild(track);
    root.append(head, rule, rail);
    start.before(root); // below Start Now, above everything else

    // ---- the row: one card along per arrow, looping ----
    let index = LOOP ? N : 0,
        sliding = false;
    const cardW = () => cards[0].getBoundingClientRect().width;
    const place = (animate) => {
        track.style.transition = animate
            ? 'transform .8s cubic-bezier(.65, 0, .35, 1)'
            : 'none';
        track.style.transform = `translateX(${(-index * cardW()).toFixed(1)}px)`;
        count.querySelector('b').textContent = String(
            (Math.round(index) % N) + 1,
        ).padStart(2, '0');
    };
    const go = (d) => {
        if (sliding || !LOOP) return;
        sliding = true;
        index = Math.round(index) + d; // (the scroll may have left the row between two cards)
        place(true);
    };
    track.addEventListener('transitionend', (e) => {
        if (e.target !== track) return;
        sliding = false;
        if (index >= 2 * N) index -= N;
        else if (index < N) index += N; // (back to the middle copy, unseen)
        place(false);
    });
    prev.addEventListener('click', () => go(-1));
    next.addEventListener('click', () => go(1));
    place(false);
    const onResize = () => place(false);
    addEventListener('resize', onResize);

    // ---- hover: the blue fill (with the normal mouse pointer: the user removed the sample's "Explore Case" cursor) ----
    let hovered = null,
        lastPointer = 'mouse'; // (a mouse hovers; a finger taps)
    rail.addEventListener(
        'pointerdown',
        (e) => {
            lastPointer = e.pointerType;
        },
        { passive: true },
    );
    const setHover = (c) => {
        if (hovered === c) return;
        if (hovered) hovered.classList.remove('on');
        hovered = c;
        if (c) c.classList.add('on');
    };
    rail.addEventListener('pointermove', (e) => {
        if (e.pointerType !== 'mouse') return;
        setHover(e.target.closest('.cs-card'));
    });
    rail.addEventListener('pointerleave', (e) => {
        if (e.pointerType === 'mouse') setHover(null);
    });
    const openCase = (c) =>
        document.dispatchEvent(
            new CustomEvent('opticore:case', {
                detail: {
                    case: +c.dataset.case,
                    title: CASES[+c.dataset.case].description,
                },
            }),
        );
    // ---- touch: swipe left/right between cards; a tap shows the blue briefly, then opens the case ----
    let sx = null,
        sy = 0,
        moved = false;
    rail.addEventListener(
        'touchstart',
        (e) => {
            if (e.touches.length !== 1) return;
            sx = e.touches[0].clientX;
            sy = e.touches[0].clientY;
            moved = false;
        },
        { passive: true },
    );
    rail.addEventListener(
        'touchmove',
        (e) => {
            if (sx === null) return;
            const dx = e.touches[0].clientX - sx,
                dy = e.touches[0].clientY - sy;
            if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.2) {
                go(dx < 0 ? 1 : -1);
                sx = null;
                moved = true;
            } else if (Math.abs(dy) > 12) moved = true;
        },
        { passive: true },
    );
    rail.addEventListener('touchend', () => {
        sx = null;
    });
    rail.addEventListener('click', (e) => {
        const c = e.target.closest('.cs-card');
        if (!c || moved) return;
        if (lastPointer === 'touch') {
            c.classList.add('on');
            setTimeout(() => {
                c.classList.remove('on');
                openCase(c);
            }, 600);
        } else openCase(c);
    });
    rail.addEventListener('keydown', (e) => {
        const c = e.target.closest('.cs-card');
        if (c && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            openCase(c);
        }
    });

    // ---- rising with the scroll ----
    const clamp = (v) => Math.min(Math.max(v, 0), 1);
    let frame = 0,
        lastRow = LOOP ? N : 0,
        shown = -1;
    function render() {
        frame = requestAnimationFrame(render);
        const st = icon.logoState,
            f = st ? st.f : 0;
        const u = clamp((f - RISE[0]) / (RISE[1] - RISE[0])),
            v = clamp((f - LEAVE[0]) / (LEAVE[1] - LEAVE[0]));
        const key = u + v; // (0 below, 1 in place, 2 gone above)
        // the scroll moves the row along, card 1 to the last, while the section is in place (the middle copy of the cards)
        const c = CLIENT_CARD_FRAMES
                ? clamp((f - CARDS[0]) / (CARDS[1] - CARDS[0]))
                : 0,
            row = LOOP ? N + c * (N - 1) : 0;
        if (row !== lastRow && !sliding) {
            lastRow = row;
            index = row;
            place(false); // (only when the scroll moved it: the arrows keep their own place until it does)
        }
        if (key === shown) return;
        shown = key;
        root.style.visibility = u > 0 && v < 1 ? 'visible' : 'hidden';
        root.style.translate = `0 ${((1 - u - v) * 100).toFixed(3)}%`;
        const usable = u > 0 && v < 1; // (usable whenever it is on screen, not only when it fits exactly: the user's report)
        root.inert = !usable;
        if (!usable) setHover(null);
    }
    frame = requestAnimationFrame(render);

    // ---- for the glass copies (Start Now's and the modal's): the section drawn from the page as it is now ----
    window.ocDrawClients = (g, ox, oy) => {
        if (shown <= 0 || shown >= 2) return;
        const R = (e) => e.getBoundingClientRect();
        const text = (e, align) => {
            // one line of text, as laid out
            const cs = getComputedStyle(e),
                r = R(e);
            if (!r.width) return;
            g.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
            g.fillStyle = cs.color;
            g.textBaseline = 'middle';
            g.textAlign = align || 'left';
            g.fillText(
                e.textContent,
                (align === 'center' ? r.left + r.width / 2 : r.left) - ox,
                r.top + r.height / 2 - oy,
            );
        };
        const sec = R(root);
        g.save();
        g.beginPath();
        g.rect(sec.left - ox, sec.top - oy, sec.width, sec.height);
        g.clip();
        g.fillStyle = '#fbfbfc';
        g.fillRect(sec.left - ox, sec.top - oy, sec.width, sec.height);
        title.querySelectorAll('span').forEach((sp) => text(sp));
        text(count.querySelector('b'));
        text(count.querySelector('span'));
        [prev, next].forEach((b) => {
            const r = R(b),
                cs = getComputedStyle(b);
            g.beginPath();
            g.arc(
                r.left + r.width / 2 - ox,
                r.top + r.height / 2 - oy,
                r.width / 2 - 0.75,
                0,
                Math.PI * 2,
            );
            if (cs.backgroundColor !== 'rgba(0, 0, 0, 0)') {
                g.fillStyle = cs.backgroundColor;
                g.fill();
            }
            g.strokeStyle = '#0b3a91';
            g.lineWidth = 1.5;
            g.stroke();
        });
        const rr = R(rule);
        g.fillStyle = '#e4e5ea';
        g.fillRect(rr.left - ox, rr.top - oy, rr.width, 1);
        const rl = R(rail);
        g.save();
        g.beginPath();
        g.rect(rl.left - ox, rl.top - oy, rl.width, rl.height);
        g.clip();
        cards.forEach((c) => {
            const r = R(c);
            if (r.right < rl.left || r.left > rl.right) return;
            const fr = R(c.querySelector('.cs-fill'));
            if (fr.height > 0.5) {
                g.fillStyle = '#0b3a91';
                g.fillRect(fr.left - ox, fr.top - oy, fr.width, fr.height);
            }
            g.fillStyle = '#e4e5ea';
            g.fillRect(r.right - 1 - ox, r.top - oy, 1, r.height);
            text(c.querySelector('.cs-label'));
            c.querySelectorAll('.cs-name span').forEach((sp) => text(sp));
            c.querySelectorAll('.cs-pname, .cs-prole').forEach((t) => text(t));
        });
        g.restore();
        g.restore();
    };

    return function destroy() {
        cancelAnimationFrame(frame);
        removeEventListener('resize', onResize);
        window.ocDrawClients = null;
        root.remove();
    };
}
