import { useEffect } from 'react';

/**
 * On a phone every table row turns into a small card (the look lives in
 * `cms-glass.css`). The cards need each cell to know its column name, so this
 * copies the header text onto the cells as `data-label`, and keeps doing it as
 * pages load rows. Add `data-cards="off"` on a table to keep it as a table.
 */
function label(table: HTMLTableElement) {
    const heads = Array.from(table.querySelectorAll('thead th'));

    if (heads.length === 0 || table.dataset.cards === 'off') {
        return;
    }

    const names = heads.map((th) => (th.textContent ?? '').trim());

    table.dataset.cards = 'on';
    table.querySelectorAll('tbody tr').forEach((row) => {
        let column = 0;

        Array.from(row.children).forEach((cell) => {
            const span = Number((cell as HTMLTableCellElement).colSpan) || 1;

            const element = cell as HTMLElement;

            // a cell that is only a picture (a logo, a cover) has nothing to say in a card
            if (
                element.querySelector('img') &&
                !element.querySelector('a, button') &&
                (element.textContent ?? '').trim() === ''
            ) {
                element.dataset.mediaOnly = '1';
            } else {
                delete element.dataset.mediaOnly;
            }

            if (span > 1) {
                (cell as HTMLElement).dataset.wide = '1';
            } else if (!(cell as HTMLElement).dataset.label) {
                (cell as HTMLElement).dataset.label = names[column] ?? '';
            }

            column += span;
        });
    });
}

export default function ResponsiveTables() {
    useEffect(() => {
        let frame = 0;
        const run = () => {
            frame = 0;
            document
                .querySelectorAll<HTMLTableElement>('.cms-glass table')
                .forEach(label);
        };
        const schedule = () => {
            if (frame === 0) {
                frame = requestAnimationFrame(run);
            }
        };

        run();

        const watcher = new MutationObserver(schedule);

        watcher.observe(document.body, { childList: true, subtree: true });

        return () => {
            watcher.disconnect();
            cancelAnimationFrame(frame);
        };
    }, []);

    return null;
}
