import type { RefObject } from 'react';
import { useEffect, useRef } from 'react';

const STOPS =
    'a[href], button:not(:disabled), input:not(:disabled):not([type="hidden"]), select:not(:disabled), textarea:not(:disabled), summary, [tabindex="0"]';

// Where the person was before a dialog opened. A dialog whose field takes the focus by itself has already moved it by the
// time the dialog can look.
let outside: HTMLElement | null = null;

if (typeof document !== 'undefined') {
    document.addEventListener('focusin', (event) => {
        const target = event.target as HTMLElement;

        if (!target.closest('[role="dialog"]')) {
            outside = target;
        }
    });
}

/**
 * What a keyboard or screen reader user expects of a dialog: focus moves into it, Tab stays inside, Escape closes it,
 * and focus returns to where it was. The dialog element needs `tabIndex={-1}`. It takes the focus itself, not its first
 * field, so a phone does not open its keyboard over it. With dialogs on top of each other only the top one listens.
 * Give `active` when the element is not mounted and unmounted with the dialog.
 */
export default function useDialogKeys(
    ref: RefObject<HTMLElement | null>,
    onClose: () => void,
    active = true,
) {
    const close = useRef(onClose);

    useEffect(() => {
        close.current = onClose;
    });

    useEffect(() => {
        const dialog = ref.current;

        if (!active || !dialog) {
            return;
        }

        const now = document.activeElement as HTMLElement | null;
        const inside = dialog.contains(now);
        // a button that switched itself off while it worked has already lost the focus
        const before = inside || now === document.body ? outside : now;

        if (!inside) {
            dialog.focus({ preventScroll: true });
        }

        const onKeyDown = (event: KeyboardEvent) => {
            const open = document.querySelectorAll('[role="dialog"]');

            if (open[open.length - 1] !== dialog) {
                return;
            }

            if (event.key === 'Escape') {
                close.current();
            }

            if (event.key !== 'Tab') {
                return;
            }

            const stops = [
                ...dialog.querySelectorAll<HTMLElement>(STOPS),
            ].filter((el) => el.getClientRects().length > 0);
            const at = document.activeElement;
            const within = dialog.contains(at) && at !== dialog;
            const goal = event.shiftKey
                ? (!within || at === stops[0]) && stops.at(-1)
                : (!dialog.contains(at) || at === stops.at(-1)) && stops[0];

            if (goal) {
                event.preventDefault();
                goal.focus();
            }
        };

        document.addEventListener('keydown', onKeyDown);

        return () => {
            document.removeEventListener('keydown', onKeyDown);
            const at = document.activeElement;

            // not when the person has already moved on to something else
            if (!at || at === document.body || dialog.contains(at)) {
                before?.focus?.({ preventScroll: true });
            }
        };
    }, [ref, active]);
}
