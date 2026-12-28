// Runs inside the page. Returns layout faults at the current size.
export function measure() {
    const W = window.innerWidth;
    const out = [];
    const seen = new Set();
    const name = (el) => {
        const cls = (el.getAttribute('class') || '').trim().slice(0, 90);
        const text = (el.innerText || el.getAttribute('aria-label') || '')
            .trim()
            .replace(/\s+/g, ' ')
            .slice(0, 40);

        return `${el.tagName.toLowerCase()}${cls ? `.[${cls}]` : ''} "${text}"`;
    };
    const add = (kind, el, detail) => {
        const key = `${kind}|${name(el)}`;

        if (!seen.has(key) && seen.size < 60) {
            seen.add(key);
            out.push({ kind, el: name(el), detail });
        }
    };
    const root = document.documentElement;

    if (root.scrollWidth > W + 1) {
        out.push({
            kind: 'page-overflow',
            el: 'html',
            detail: `${root.scrollWidth} > ${W}`,
        });
    }

    const style = new Map();
    const css = (el) => {
        if (!style.has(el)) {
            style.set(el, getComputedStyle(el));
        }

        return style.get(el);
    };
    // The nearest ancestor that scrolls or clips sideways.
    const clipper = (el) => {
        for (
            let p = el.parentElement;
            p && p !== document.body;
            p = p.parentElement
        ) {
            if (css(p).overflowX !== 'visible') {
                return p;
            }
        }

        return null;
    };
    const visible = (el) =>
        el.checkVisibility?.({
            opacityProperty: true,
            visibilityProperty: true,
        }) ?? true;
    const targets = [];
    // A control that no amount of scrolling brings into view, such as a button below a page that cannot scroll.
    const unreachable = (el) => {
        let r = el.getBoundingClientRect();
        let fixed = false;

        for (let p = el; p && p !== document.body; p = p.parentElement) {
            const s = css(p);

            if (p !== el && s.overflowY !== 'visible') {
                const c = p.getBoundingClientRect();

                if (c.height < 2) {
                    return false; // a closed panel
                }

                if (['auto', 'scroll'].includes(s.overflowY)) {
                    r = c;
                } else if (r.top > c.bottom - 4 || r.bottom < c.top + 4) {
                    return true;
                }
            }

            if (s.position === 'fixed') {
                fixed = true;
                break;
            }
        }

        const y = fixed ? 0 : window.scrollY;
        const end = fixed ? window.innerHeight : root.scrollHeight;

        return r.top + y > end - 4 || r.bottom + y < 4;
    };

    for (const el of document.body.querySelectorAll('*')) {
        if (el.closest('svg') && el.tagName !== 'svg') {
            continue;
        }

        const r = el.getBoundingClientRect();

        if (r.width < 2 || r.height < 2 || !visible(el)) {
            continue;
        }

        const s = css(el);
        const clip = clipper(el);
        const hasText = [...el.childNodes].some(
            (n) => n.nodeType === 3 && n.textContent.trim(),
        );
        const interactive = el.matches(
            'a[href],button,input:not([type=hidden]),select,textarea,[role=button],[role=switch]',
        );

        if (
            (hasText || interactive || el.tagName === 'IMG') &&
            !el.closest('[aria-hidden=true],.sr-only')
        ) {
            if (
                !clip &&
                (r.right > W + 1 || r.left < -1) &&
                r.left < W &&
                r.right > 0
            ) {
                add(
                    'off-screen',
                    el,
                    `${Math.round(r.left)}..${Math.round(r.right)}`,
                );
            }

            // Cut by a parent that hides (does not scroll) its overflow.
            if (clip && ['hidden', 'clip'].includes(css(clip).overflowX)) {
                const c = clip.getBoundingClientRect();

                if (c.width > 2 && r.left < c.right && r.right > c.right + 2) {
                    add(
                        'cut-off',
                        el,
                        `by ${Math.round(r.right - c.right)}px in ${name(clip).slice(0, 70)}`,
                    );
                }
            }
        }

        if (hasText) {
            if (
                s.overflowX === 'hidden' &&
                s.textOverflow !== 'ellipsis' &&
                el.scrollWidth > el.clientWidth + 2 &&
                el.clientWidth > 4
            ) {
                add(
                    'text-clipped',
                    el,
                    `${el.scrollWidth} > ${el.clientWidth}`,
                );
            }

            if (parseFloat(s.fontSize) < 11) {
                add('tiny-text', el, s.fontSize);
            }

            const text = el.innerText?.trim() ?? '';

            // One word per line, or a word broken over lines: the column is too narrow.
            if (
                text.length > 12 &&
                r.width < 48 &&
                r.height > 90 &&
                s.writingMode === 'horizontal-tb'
            ) {
                add(
                    'squeezed',
                    el,
                    `${Math.round(r.width)}x${Math.round(r.height)}`,
                );
            }
        }

        if (
            interactive &&
            !el.closest('.sr-only') &&
            !el.matches('.sr-only') &&
            s.pointerEvents !== 'none'
        ) {
            const box = el.matches('input[type=checkbox],input[type=radio]')
                ? (el.closest('label') ?? el).getBoundingClientRect()
                : r;
            const inline = el.tagName === 'A' && s.display === 'inline';

            if (!el.closest('[aria-hidden=true],[inert]') && unreachable(el)) {
                add('unreachable', el, `top ${Math.round(r.top)}`);
            }

            // an invisible edge (::before or ::after) that widens what can be pressed
            const edge = Math.max(
                ...['::before', '::after'].map((side) => {
                    const more = getComputedStyle(el, side);

                    return more.content !== 'none' &&
                        more.position === 'absolute'
                        ? Math.max(0, -parseFloat(more.top) || 0)
                        : 0;
                }),
            );

            if (
                !inline &&
                (box.width + edge * 2 < 24 || box.height + edge * 2 < 24)
            ) {
                add(
                    'small-target',
                    el,
                    `${Math.round(box.width)}x${Math.round(box.height)}`,
                );
            }

            if (!clip || css(clip).overflowX === 'visible') {
                targets.push([el, r]);
            }
        }
    }

    // Controls lying on top of each other, ignoring fixed bars.
    for (let i = 0; i < targets.length && i < 250; i++) {
        for (let j = i + 1; j < targets.length && j < 250; j++) {
            const [a, ra] = targets[i];
            const [b, rb] = targets[j];

            if (a.contains(b) || b.contains(a)) {
                continue;
            }

            const x = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left);
            const y = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);

            if (x > 4 && y > 4) {
                const pinned = (el) => {
                    for (let p = el; p; p = p.parentElement) {
                        if (
                            ['fixed', 'sticky', 'absolute'].includes(
                                css(p).position,
                            )
                        ) {
                            return true;
                        }
                    }

                    return false;
                };

                if (!pinned(a) && !pinned(b)) {
                    add('overlap', a, `with ${name(b)}`);
                }
            }
        }
    }

    return out;
}

// Faults that do not depend on the size.
export function semantics() {
    const out = [];
    const label = (el) =>
        (el.getAttribute('class') || el.outerHTML).slice(0, 90);

    for (const el of document.querySelectorAll('button,a[href]')) {
        const named =
            el.textContent.trim() || // not innerText: that is empty inside a closed <details>
            el.getAttribute('aria-label') ||
            el.getAttribute('title') ||
            el.querySelector('img[alt]:not([alt=""]),svg[aria-label],.sr-only');

        if (!named && !el.closest('[aria-hidden=true]')) {
            out.push({ kind: 'no-name', el: `${el.tagName} ${label(el)}` });
        }
    }

    for (const el of document.querySelectorAll(
        'input:not([type=hidden]),select,textarea',
    )) {
        if (
            !el.labels?.length &&
            !el.getAttribute('aria-label') &&
            !el.getAttribute('aria-labelledby') &&
            !el.closest('[aria-hidden=true]')
        ) {
            out.push({
                kind: 'no-label',
                el: `${el.name || el.placeholder || el.type} ${label(el)}`,
            });
        }
    }

    for (const img of document.images) {
        if (img.complete && !img.naturalWidth && img.src) {
            out.push({ kind: 'broken-image', el: img.src });
        }

        if (!img.hasAttribute('alt')) {
            out.push({ kind: 'no-alt', el: img.src });
        }
    }

    if (!document.querySelector('h1')) {
        out.push({ kind: 'no-h1', el: location.pathname });
    }

    return out;
}
