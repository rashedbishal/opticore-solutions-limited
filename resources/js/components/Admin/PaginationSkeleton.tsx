import { router } from '@inertiajs/react';
import { useEffect } from 'react';
import { isPaginationVisit } from '@/lib/paginationVisit';

/** A skeleton stays at least this long, so a quick answer does not just blink. */
const MIN_SHOWN_MS = 350;
const ROWS = 10;
const WIDTHS = [62, 78, 48, 70, 56, 84, 44, 66];

/** The card a table sits in: the nearest rounded block around it (or its parent). */
function cardOf(table: HTMLElement): HTMLElement {
    return (
        table.closest<HTMLElement>("[class*='rounded']") ??
        table.parentElement ??
        table
    );
}

function skeletonFor(table: HTMLElement): HTMLElement {
    const columns = Math.max(
        table.querySelectorAll('thead th').length,
        table.querySelector('tbody tr')?.children.length ?? 0,
        2,
    );
    const root = document.createElement('div');
    root.className = 'cms-skeleton';
    root.setAttribute('aria-hidden', 'true');
    root.style.setProperty('--cols', String(columns));

    // the header, then the rows (ten to a page); each cell is one shimmering bar
    for (let row = 0; row <= ROWS; row++) {
        const line = document.createElement('div');
        line.className = 'cms-skeleton-row';

        for (let col = 0; col < columns; col++) {
            const bar = document.createElement('i');
            bar.className = 'cms-skeleton-bar';
            bar.style.width = `${WIDTHS[(row * 3 + col * 5) % WIDTHS.length]}%`;
            line.appendChild(bar);
        }

        root.appendChild(line);
    }

    return root;
}

/**
 * Turning the page of a CMS list: every table on the page is covered by a shimmering skeleton while the next page
 * loads. It is put over the table's own card and taken off again when the visit has finished, so no page needs to
 * know about it.
 */
export default function usePaginationSkeleton(): void {
    useEffect(() => {
        let shown: {
            node: HTMLElement;
            card: HTMLElement;
            table: HTMLElement;
            position: string;
        }[] = [];
        let since = 0;
        let timer: ReturnType<typeof setTimeout> | undefined;

        const clear = () => {
            for (const s of shown) {
                s.node.remove();
                s.card.style.position = s.position;
                s.table.removeAttribute('aria-busy');
            }

            shown = [];
        };

        const offStart = router.on('start', (event) => {
            if (!isPaginationVisit(event.detail.visit)) {
                return;
            }

            clearTimeout(timer);
            clear();
            since = Date.now();

            document
                .querySelectorAll<HTMLElement>('main table')
                .forEach((table) => {
                    const card = cardOf(table);
                    const position = card.style.position;

                    if (getComputedStyle(card).position === 'static') {
                        card.style.position = 'relative';
                    }

                    const node = skeletonFor(table);
                    card.appendChild(node);
                    table.setAttribute('aria-busy', 'true');
                    shown.push({ node, card, table, position });
                });
        });

        const offFinish = router.on('finish', () => {
            if (shown.length === 0) {
                return;
            }

            clearTimeout(timer);
            timer = setTimeout(
                clear,
                Math.max(0, MIN_SHOWN_MS - (Date.now() - since)),
            );
        });

        return () => {
            clearTimeout(timer);
            offStart();
            offFinish();
            clear();
        };
    }, []);
}
