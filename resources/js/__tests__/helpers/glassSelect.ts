import type { UserEvent } from '@testing-library/user-event';
import { fireEvent, screen } from '@testing-library/react';

/**
 * The CMS draws every dropdown with GlassSelect: a button that opens a list of
 * options, not a native <select>. These helpers let a test use it the way a
 * person does.
 */
export function glassSelects(root: ParentNode = document.body): HTMLElement[] {
    return Array.from(
        root.querySelectorAll<HTMLElement>('button[aria-haspopup="listbox"]'),
    );
}

/**
 * Open a dropdown and pick an option by its visible text. The pills are drawn
 * invisible until they are positioned on screen, which jsdom never does, so
 * they count as hidden and have no accessible name: they are matched by text.
 */
export async function chooseGlassOption(
    user: UserEvent,
    field: HTMLElement,
    option: string | RegExp,
): Promise<void> {
    await user.click(field);

    const match = screen
        .queryAllByRole('option', { hidden: true })
        .find((o) =>
            typeof option === 'string'
                ? o.textContent?.trim() === option
                : option.test(o.textContent ?? ''),
        );

    if (!match) {
        throw new Error(`No option "${String(option)}" in the dropdown.`);
    }

    // The pills ignore the pointer until they are on screen, so click directly.
    fireEvent.click(match);
}
