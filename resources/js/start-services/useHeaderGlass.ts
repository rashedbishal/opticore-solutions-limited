/**
 * The header of the website pages has nothing of its own behind it. What scrolls up
 * into its room blurs, more the higher it goes, and each control in it (logo, back,
 * search, account) turns white over dark content and dark over light content.
 * Every device gets this. Only where the browser cannot blur, or the visitor has
 * asked for less transparency, the content fades away there instead and the
 * controls stay as they are.
 */
import { useEffect } from 'react';
import { isWeakPhone } from '@/new-home/lite.js';
import './header-glass.css';

const CONTROLS = '.osd-logo, .osl-head > a, .osd-back, .osd-search, .oum';
// how far below the header the blur begins, in pixels
const REACH = 12;
// colours are looked at this often while scrolling, in milliseconds
const EVERY = 120;
const SETTLE = 700;
// brightness (0 to 255) under which a control turns white, and over which it turns back;
// the gap keeps it from flickering on a middle tone
const TO_DARK = 115;
const TO_LIGHT = 145;

// a small copy of each picture, and the brightness of each colour, kept once looked at
const SIDE = 24;
const pictures = new WeakMap<
    Element,
    { src: string; data: Uint8ClampedArray | null }
>();
const colours = new Map<string, number | null>();
let pen: CanvasRenderingContext2D | null = null;

/** The pixels of whatever `paint` draws, shrunk to SIDE by SIDE. */
function pixels(paint: (to: CanvasRenderingContext2D) => void) {
    pen ??= Object.assign(document.createElement('canvas'), {
        width: SIDE,
        height: SIDE,
    }).getContext('2d', { willReadFrequently: true });

    if (!pen) {
        return null;
    }

    pen.clearRect(0, 0, SIDE, SIDE);

    try {
        paint(pen);

        return pen.getImageData(0, 0, SIDE, SIDE).data;
    } catch {
        return null; // a picture from another site cannot be read
    }
}

/** The mean brightness of the 3 by 3 pixels around one spot; null if they are see-through. */
function around(data: Uint8ClampedArray, column: number, row: number) {
    let sum = 0;
    let solid = 0;

    for (let y = row - 1; y <= row + 1; y++) {
        for (let x = column - 1; x <= column + 1; x++) {
            const i =
                4 *
                (SIDE * Math.min(SIDE - 1, Math.max(0, y)) +
                    Math.min(SIDE - 1, Math.max(0, x)));
            const alpha = data[i + 3] / 255;
            solid += alpha;
            sum +=
                alpha *
                (0.2126 * data[i] +
                    0.7152 * data[i + 1] +
                    0.0722 * data[i + 2]);
        }
    }

    return solid > 4.5 ? sum / solid : null;
}

function ofColour(colour: string) {
    let light = colours.get(colour);

    if (light === undefined) {
        const data = pixels((to) => {
            to.fillStyle = colour;
            to.fillRect(0, 0, SIDE, SIDE);
        });
        light = data && around(data, 1, 1);
        colours.set(colour, light);
    }

    return light;
}

/** The part of a picture or video that is under one point of the screen. */
function ofPicture(
    element: HTMLImageElement | HTMLVideoElement,
    x: number,
    y: number,
) {
    const video = element instanceof HTMLVideoElement;
    const width = video ? element.videoWidth : element.naturalWidth;
    const height = video ? element.videoHeight : element.naturalHeight;

    if (!width || !height || (!video && !element.complete)) {
        return null;
    }

    const src = element.currentSrc;
    let data = video ? undefined : pictures.get(element);

    if (data?.src !== src) {
        data = {
            src,
            data: pixels((to) => to.drawImage(element, 0, 0, SIDE, SIDE)),
        };

        if (!video) {
            pictures.set(element, data);
        }
    }

    if (!data.data) {
        return null;
    }

    // where the picture really is in its box: it may be cropped to fill it, or fitted with bars
    const box = element.getBoundingClientRect();
    const fit = getComputedStyle(element).objectFit;
    const scale =
        fit === 'cover'
            ? Math.max(box.width / width, box.height / height)
            : Math.min(box.width / width, box.height / height);
    const w = fit === 'fill' ? box.width : width * scale;
    const h = fit === 'fill' ? box.height : height * scale;
    const u = (x - box.left - (box.width - w) / 2) / w;
    const v = (y - box.top - (box.height - h) / 2) / h;

    return u < 0 || u >= 1 || v < 0 || v >= 1
        ? null
        : around(data.data, Math.floor(u * SIDE), Math.floor(v * SIDE));
}

function ofElement(element: Element, x: number, y: number): number | null {
    if (
        element instanceof HTMLImageElement ||
        element instanceof HTMLVideoElement
    ) {
        return ofPicture(element, x, y);
    }

    const style = getComputedStyle(element);

    if (style.opacity === '0') {
        return null;
    }

    // a gradient counts as the mean of its colours
    const stops = style.backgroundImage.startsWith('linear-gradient')
        ? (style.backgroundImage.match(/rgba?\([^)]*\)|#[0-9a-f]{3,8}/gi) ?? [])
              .map(ofColour)
              .filter((light) => light !== null)
        : [];

    return stops.length
        ? stops.reduce((sum, light) => sum + light, 0) / stops.length
        : ofColour(style.backgroundColor);
}

/** The brightness of the page under one point, the header itself left out. */
function under(x: number, y: number, header: Element) {
    for (const element of document.elementsFromPoint(x, y)) {
        if (!header.contains(element)) {
            const light = ofElement(element, x, y);

            if (light !== null) {
                return light;
            }
        }
    }

    return 255;
}

export function useHeaderGlass() {
    useEffect(() => {
        const header = document.querySelector<HTMLElement>(
            '.osd-top, .osl-head',
        );

        if (!header?.parentElement) {
            return;
        }

        const blurs =
            window.CSS?.supports?.('(backdrop-filter: blur(1px))') ||
            window.CSS?.supports?.('(-webkit-backdrop-filter: blur(1px))');
        const fade =
            !blurs ||
            window.matchMedia('(prefers-reduced-transparency: reduce)').matches;

        // the app's own address: in a stylesheet the dev server would take it for its own
        header.style.setProperty(
            '--logo-dark',
            `url("${location.origin}/images/logo/opticore-logo-dark.webp")`,
        );

        // at the end of the page's own frame, so the rules between its blocks still hold
        const veil = document.createElement('div');
        veil.className = 'ohg';
        veil.setAttribute('aria-hidden', 'true');
        // three blurs stacked cost a low-end phone a quarter of its frames while it scrolls: it gets the middle one
        veil.toggleAttribute('data-light', isWeakPhone());
        veil.innerHTML = '<i></i><i></i><i></i>';

        if (!fade) {
            header.parentElement.append(veil);
        }

        const blocks = () => {
            const found: HTMLElement[] = [];

            for (
                let next = header.nextElementSibling;
                next;
                next = next.nextElementSibling
            ) {
                if (next instanceof HTMLElement && next !== veil) {
                    found.push(next);
                }
            }

            return found;
        };

        const fadeContent = () => {
            const edge = header.getBoundingClientRect().bottom;

            for (const block of blocks()) {
                const { top, bottom } = block.getBoundingClientRect();

                // measured in the block's own box, since a mask moves with it
                block.style.maskImage =
                    top < edge - 1 && bottom > 0
                        ? `linear-gradient(transparent ${edge * 0.5 + 10 - top}px, #000 ${edge + 10 - top}px)`
                        : '';
            }
        };

        const tone = () => {
            // with the fade the content is gone before it gets behind a control: they stay dark
            if (fade) {
                return;
            }

            const scrolled = window.scrollY > 1;
            const found = header.querySelectorAll<HTMLElement>(CONTROLS);

            for (const control of found) {
                const box = control.getBoundingClientRect();
                const was = control.hasAttribute('data-dark');
                let dark = false;

                if (scrolled && box.width) {
                    const y = box.top + box.height / 2;
                    // a wide one (the logo, the back button) is looked at in two places
                    const spots =
                        box.width > box.height * 1.5 ? [0.3, 0.75] : [0.5];
                    const light =
                        spots.reduce(
                            (sum, at) =>
                                sum +
                                under(box.left + box.width * at, y, header),
                            0,
                        ) / spots.length;

                    dark = light < (was ? TO_LIGHT : TO_DARK);
                }

                control.toggleAttribute('data-dark', dark);
            }
        };

        let frame = 0;
        let later = 0;
        let looked = 0;
        let settled = 0;

        const look = () => {
            looked = performance.now();
            tone();
        };

        const paint = () => {
            frame = 0;

            if (fade) {
                fadeContent();
            } else {
                veil.toggleAttribute('data-on', window.scrollY > 1);
            }

            const wait = looked + EVERY - performance.now();
            window.clearTimeout(later);

            if (wait <= 0 || window.scrollY <= 1) {
                look();
            } else {
                later = window.setTimeout(look, wait);
            }

            // and once more after it rests: blocks that were still fading in are there by then
            window.clearTimeout(settled);
            settled = window.setTimeout(look, SETTLE);
        };

        const update = () => {
            frame ||= requestAnimationFrame(paint);
        };

        const measure = () => {
            veil.style.height = `${header.offsetHeight + REACH}px`;
            update();
        };

        const size = window.ResizeObserver && new ResizeObserver(measure);
        size?.observe(header);
        measure();
        window.addEventListener('scroll', update, { passive: true });
        window.addEventListener('resize', measure);

        return () => {
            size?.disconnect();
            window.removeEventListener('scroll', update);
            window.removeEventListener('resize', measure);
            cancelAnimationFrame(frame);
            window.clearTimeout(later);
            window.clearTimeout(settled);
            veil.remove();

            for (const block of blocks()) {
                block.style.maskImage = '';
            }
        };
    }, []);
}
