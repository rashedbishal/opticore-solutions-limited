import type {
    ComponentProps,
    MouseEvent,
    ReactNode,
    SyntheticEvent,
} from 'react';
import { useState } from 'react';

// The admin panel's folding sections (LeadNavGroup) move at this pace.
const TIMING = { duration: 250, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' };

// Room under the contents for the glass's shadows, inside the clip; a closed section keeps none of it.
const ROOM = 14;
const OPEN = { paddingBottom: `${ROOM}px`, marginBottom: `-${ROOM}px` };
const CLOSED = { height: '0px', paddingBottom: '0px', marginBottom: '0px' };

const running = new WeakMap<HTMLDetailsElement, Animation>();

const bodyOf = (details: HTMLDetailsElement) =>
    details.querySelector<HTMLElement>(':scope > [data-fold]');

const makeRoom = (body: HTMLElement) =>
    Object.assign(body.style, { height: '', ...OPEN });

/** Open or close a section smoothly; pressed again halfway, it turns around from where it is. */
function fold(details: HTMLDetailsElement, open: boolean) {
    const body = bodyOf(details);

    if (!body) {
        details.open = open;

        return;
    }

    const wasOpen = details.open;
    const now = getComputedStyle(body);
    const from = wasOpen
        ? {
              height: now.height,
              paddingBottom: now.paddingBottom,
              marginBottom: now.marginBottom,
              opacity: now.opacity,
          }
        : { ...CLOSED, opacity: 0 };
    running.get(details)?.cancel();
    running.delete(details);
    makeRoom(body);

    // `open` stays on until the section has closed, or its contents would vanish at once
    details.open = true;
    details.toggleAttribute('data-closing', !open);

    const settle = () => {
        running.delete(details);
        details.removeAttribute('data-closing');
        details.open = open;

        // closed, it keeps no height: the glass engine still measures what is inside for a moment
        if (!open) {
            Object.assign(body.style, CLOSED);
        }
    };

    if (
        typeof body.animate !== 'function' ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
        settle();

        return;
    }

    window.dispatchEvent(new Event('ui:fold'));
    const full = body.getBoundingClientRect().height;
    const animation = body.animate(
        [
            from,
            open
                ? { height: `${full}px`, ...OPEN, opacity: 1 }
                : { ...CLOSED, opacity: 0 },
        ],
        { ...TIMING, fill: 'forwards' },
    );
    running.set(details, animation);
    animation.onfinish = () => {
        settle();
        animation.cancel();
    };
}

/**
 * A section that folds open under its heading, instead of jumping open. It is a native <details>, so the keyboard,
 * screen readers and "find in page" work as usual. Sections with the same `group` close each other.
 */
export function Fold({
    summary,
    summaryClassName,
    group,
    defaultOpen,
    children,
    ...rest
}: Omit<ComponentProps<'details'>, 'open' | 'name' | 'summary' | 'onToggle'> & {
    summary: ReactNode;
    summaryClassName?: string;
    group?: string;
    defaultOpen?: boolean;
}) {
    // only the first state: afterwards the section keeps its own, also when the page draws itself again
    const [initial] = useState(defaultOpen);

    const press = (event: MouseEvent<HTMLElement>) => {
        const details = event.currentTarget.parentElement as HTMLDetailsElement;
        const open = !details.open || details.hasAttribute('data-closing');
        event.preventDefault();

        if (open && group) {
            document
                .querySelectorAll<HTMLDetailsElement>(
                    `details[data-fold-group="${group}"][open]:not([data-closing])`,
                )
                .forEach((other) => other !== details && fold(other, false));
        }

        fold(details, open);
    };

    // opened by the browser itself ("find in page"): the height a closed section gave up comes back
    const restore = (event: SyntheticEvent<HTMLDetailsElement>) => {
        const details = event.currentTarget;

        const body = bodyOf(details);

        if (body && details.open && !running.has(details)) {
            makeRoom(body);
        }
    };

    return (
        <details
            {...rest}
            open={initial}
            data-fold-group={group}
            onToggle={restore}
        >
            <summary className={summaryClassName} onClick={press}>
                {summary}
            </summary>
            {/* The margin and padding cancel out: they leave the glass's shadows and focus rings room inside the clip.
                The clip is always on, as the glass engine only learns of clips when it next looks for pieces. */}
            <div
                data-fold
                style={{
                    boxSizing: 'border-box',
                    margin: `0 -${ROOM}px -${ROOM}px`,
                    padding: `0 ${ROOM}px ${ROOM}px`,
                    overflow: 'hidden',
                }}
            >
                {children}
            </div>
        </details>
    );
}
