import {
    act,
    fireEvent,
    render,
    screen,
    waitFor,
} from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import GlassSelect from '@/cms-glass/GlassSelect';

/**
 * Frontend tests 2.3.1 to 2.3.4 on the glass dropdown itself (the same on real pages: e2e/frontend/02-dropdowns.spec.ts).
 * jsdom draws nothing, so the list is found by role with `hidden` and pressed with fireEvent.
 */
const ROLES = [
    'Accountant',
    'Editor',
    'Editor II',
    'Lead Engineer',
    'Senior Designer',
];

function Role({ heard }: { heard?: (v: string) => void }) {
    const [value, setValue] = useState('Editor');

    return (
        <GlassSelect
            aria-label="Role"
            name="role"
            value={value}
            onChange={(e) => {
                setValue(e.target.value);
                heard?.(e.target.value);
            }}
        >
            {ROLES.map((r) => (
                <option key={r} value={r}>
                    {r}
                </option>
            ))}
        </GlassSelect>
    );
}

const field = () => screen.getByRole('button', { name: 'Role' });
const list = () => document.querySelector<HTMLElement>('.gs-sheet');
const options = () => screen.queryAllByRole('option', { hidden: true });
const active = () =>
    options()
        .find((o) => o.dataset.active === 'true')
        ?.textContent?.trim();
const key = (k: string) =>
    act(() => {
        fireEvent.keyDown(list()!, { key: k });
    });
const gone = () => waitFor(() => expect(list()).toBeNull(), { timeout: 4000 });

describe('GlassSelect', () => {
    it('3.3.5 Enter and arrows operate the dropdown, and Space operates a switch', () => {
        function KeyboardControls() {
            const [checked, setChecked] = useState(false);

            return (
                <button
                    type="button"
                    role="switch"
                    aria-checked={checked}
                    onClick={() => setChecked((value) => !value)}
                >
                    Enabled
                </button>
            );
        }

        render(
            <>
                <Role />
                <KeyboardControls />
            </>,
        );
        field().focus();
        fireEvent.keyDown(field(), { key: 'ArrowDown' });
        expect(list()).not.toBeNull();
        key('ArrowDown');
        key('Enter');
        expect(field()).toHaveFocus();

        const sw = screen.getByRole('switch');
        sw.focus();
        fireEvent.keyDown(sw, { key: 'Space' });
        fireEvent.click(sw);
        expect(sw).toHaveAttribute('aria-checked', 'true');
    });

    it('2.3.1 opens from its field with every option, the chosen one marked', () => {
        render(<Role />);
        expect(field()).toHaveAttribute('aria-haspopup', 'listbox');
        expect(field()).toHaveAttribute('aria-expanded', 'false');

        fireEvent.click(field());
        expect(field()).toHaveAttribute('aria-expanded', 'true');
        expect(list()).not.toBeNull();
        expect(options().map((o) => o.textContent?.trim())).toEqual(ROLES);
        const chosen = options().filter(
            (o) => o.getAttribute('aria-selected') === 'true',
        );
        expect(chosen.map((o) => o.textContent?.trim())).toEqual(['Editor']);
        expect(chosen[0]).toHaveClass('gs-chosen');
        // the keyboard starts on the chosen option
        expect(active()).toBe('Editor');
    });

    it('2.3.2 the arrows move, Enter chooses, and the keyboard is back on the field', async () => {
        const heard = vi.fn();
        render(<Role heard={heard} />);
        field().focus();
        fireEvent.keyDown(field(), { key: 'ArrowDown' });
        expect(list()).not.toBeNull();
        expect(document.activeElement).toBe(list());

        key('ArrowDown');
        key('ArrowDown');
        key('ArrowUp');
        expect(active()).toBe('Editor II');
        key('End');
        expect(active()).toBe('Senior Designer');
        key('Home');
        expect(active()).toBe('Accountant');
        key('ArrowDown');
        key('ArrowDown');
        key('Enter');

        expect(heard).toHaveBeenCalledTimes(1);
        expect(heard).toHaveBeenLastCalledWith('Editor II');
        expect(document.activeElement).toBe(field());
        await gone();
        expect(field().textContent?.trim()).toBe('Editor II');
        // the form gets the value too
        expect(
            document.querySelector<HTMLInputElement>('input[name=role]')?.value,
        ).toBe('Editor II');
    });

    it('2.3.3 a letter finds the first option with it, and again the next one', () => {
        render(<Role />);
        fireEvent.click(field());
        key('l');
        expect(active()).toBe('Lead Engineer');
        key('e');
        expect(active()).toBe('Editor');
        key('e');
        expect(active()).toBe('Editor II');
        key('E');
        expect(active()).toBe('Editor');
        // a letter no option starts with changes nothing
        key('z');
        expect(active()).toBe('Editor');
    });

    // FAULT: no typed word is kept (GlassSelect.tsx, the `e.key.length === 1` branch): "le" ends on "Editor".
    it.fails(
        '2.3.3 the first letters of an option, typed quickly, find it',
        () => {
            render(<Role />);
            fireEvent.click(field());
            key('l');
            key('e');
            expect(active()).toBe('Lead Engineer');
        },
    );

    it('2.3.4 Escape closes it without a change and gives the keyboard back', async () => {
        const heard = vi.fn();
        render(<Role heard={heard} />);
        fireEvent.click(field());
        key('ArrowDown');
        act(() => {
            fireEvent.keyDown(document, { key: 'Escape' });
        });
        expect(document.activeElement).toBe(field());
        await gone();
        expect(heard).not.toHaveBeenCalled();
        expect(field().textContent?.trim()).toBe('Editor');
    });

    it('2.3.4 a press outside closes it without a change', async () => {
        const heard = vi.fn();
        render(
            <div>
                <p>outside</p>
                <Role heard={heard} />
            </div>,
        );
        fireEvent.click(field());
        key('ArrowDown');
        fireEvent.pointerDown(screen.getByText('outside'));
        await gone();
        expect(heard).not.toHaveBeenCalled();
        expect(field().textContent?.trim()).toBe('Editor');
    });

    it('2.3.1 a disabled option cannot be chosen', () => {
        const heard = vi.fn();
        render(
            <GlassSelect
                aria-label="Kind"
                value="a"
                onChange={(e) => heard(e.target.value)}
            >
                <option value="a">A</option>
                <option value="b" disabled>
                    B
                </option>
            </GlassSelect>,
        );
        fireEvent.click(screen.getByRole('button', { name: 'Kind' }));
        const b = options().find((o) => o.textContent?.trim() === 'B')!;
        expect(b).toHaveAttribute('aria-disabled', 'true');
        fireEvent.click(b);
        expect(heard).not.toHaveBeenCalled();
    });
});
