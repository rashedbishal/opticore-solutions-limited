import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import BlockedButton from '@/components/Admin/BlockedButton';
import {
    AddAction,
    CancelAction,
    DeleteAction,
    EditAction,
    SaveAction,
} from '@/components/Admin/RowActions';

/* Chapter 2.1 (docs/frontend-redesign/testing/automated/02-components-and-interactions.md): the shared buttons. */

describe('2.1.5 a switched-off button does nothing and looks switched off', () => {
    it.each([
        [
            'Save',
            (fn: () => void) => (
                <SaveAction type="button" onClick={fn} disabled />
            ),
        ],
        ['Cancel', (fn: () => void) => <CancelAction onClick={fn} disabled />],
        ['Delete', (fn: () => void) => <DeleteAction onClick={fn} disabled />],
        [
            'Add task',
            (fn: () => void) => (
                <AddAction label="Add task" onClick={fn} disabled />
            ),
        ],
    ])('%s', (name, make) => {
        const onClick = vi.fn();
        render(make(onClick));
        const button = screen.getByRole('button', { name });

        fireEvent.click(button);
        expect(onClick).not.toHaveBeenCalled();
        expect(button).toBeDisabled();
        // the theme dims it (opacity) and the class asks for it in every state
        expect(button.className).toMatch(/disabled:opacity-(30|40|50)/);
    });

    it('a busy Save is switched off and shows a spinner, keeping its name', () => {
        const onClick = vi.fn();
        render(<SaveAction type="button" onClick={onClick} processing />);
        const button = screen.getByRole('button', { name: 'Save' });

        fireEvent.click(button);
        expect(onClick).not.toHaveBeenCalled();
        expect(button).toBeDisabled();
        expect(button.querySelector('svg.animate-spin')).not.toBeNull();
    });

    it('a Delete that cannot be used says why in its tooltip, and keeps its name', () => {
        render(
            <DeleteAction
                onClick={() => {}}
                disabled
                hint="It still has open tasks"
            />,
        );
        const button = screen.getByRole('button', { name: 'Delete' });
        expect(button).toHaveAttribute('title', 'It still has open tasks');
    });

    it('a blocked button can be reached, does nothing, and gives its reason', () => {
        const onClick = vi.fn();
        const { container } = render(
            <div className="cms-glass">
                <BlockedButton
                    blocked="Close the month first"
                    onClick={onClick}
                >
                    Pay out
                </BlockedButton>
            </div>,
        );
        const button = screen.getByRole('button', { name: 'Pay out' });

        // switched off for people and screen readers, but still in the Tab order so the reason can be found
        expect(button).toHaveAttribute('aria-disabled', 'true');
        expect(button).not.toBeDisabled();
        expect(button).toHaveAccessibleDescription('Close the month first');

        fireEvent.click(button);
        expect(onClick).not.toHaveBeenCalled();
        // the press shows the reason as a small label; Escape hides it
        expect(container.querySelector('.cms-blocked-tip')).toHaveTextContent(
            'Close the month first',
        );
        fireEvent.keyDown(window, { key: 'Escape' });
        expect(container.querySelector('.cms-blocked-tip')).toBeNull();
    });

    it('without a reason it is an ordinary button', () => {
        const onClick = vi.fn();
        render(<BlockedButton onClick={onClick}>Pay out</BlockedButton>);
        fireEvent.click(screen.getByRole('button', { name: 'Pay out' }));
        expect(onClick).toHaveBeenCalledOnce();
    });
});

describe('2.1.2 / 2.1.3 the shared icon-only buttons', () => {
    it('show their name as a tooltip, the same as the screen reader reads', () => {
        render(
            <>
                <EditAction onClick={() => {}} label="Edit invoice INV-1" />
                <DeleteAction onClick={() => {}} label="Delete invoice INV-1" />
                <AddAction label="Add invoice" onClick={() => {}} />
                <SaveAction label="Save invoice" />
                <CancelAction onClick={() => {}} />
            </>,
        );

        for (const button of screen.getAllByRole('button')) {
            const name = button.getAttribute('aria-label');
            expect(name).toBeTruthy();
            expect(button).toHaveAttribute('title', name!);
            // the picture inside is hidden from screen readers, so only the name is read
            expect(button.querySelector('svg')).toHaveAttribute(
                'aria-hidden',
                'true',
            );
        }
    });
});
