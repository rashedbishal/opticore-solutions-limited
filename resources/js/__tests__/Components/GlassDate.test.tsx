import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import GlassDate from '@/cms-glass/GlassDate';

/** Frontend test 2.4.4: a date is chosen in the theme's own picker, and the page hears it as if it was typed. */
function Day({
    heard,
    ...rest
}: {
    heard?: (v: string) => void;
    name?: string;
    min?: string;
}) {
    const [value, setValue] = useState('2026-12-27');

    return (
        <GlassDate
            type="date"
            aria-label="Day"
            value={value}
            onChange={(e) => {
                setValue(e.target.value);
                heard?.(e.target.value);
            }}
            {...rest}
        />
    );
}
const field = () => screen.getByLabelText<HTMLInputElement>('Day');
const opener = () => screen.getByRole('button', { name: /^Choose a/ });
const panel = () => document.querySelector<HTMLElement>('.gd-sheet');
const cell = (text: string) =>
    [...(panel()?.querySelectorAll<HTMLElement>('.gd-cell') ?? [])].find(
        (c) => c.textContent === text && c.dataset.other !== 'true',
    ) as HTMLElement;

describe('GlassDate', () => {
    it('keeps the browser field, so typing and form values still work', () => {
        const heard = vi.fn();
        render(<Day heard={heard} name="day" />);

        expect(field().type).toBe('date');
        expect(field().name).toBe('day');
        fireEvent.change(field(), { target: { value: '2026-12-01' } });
        expect(heard).toHaveBeenLastCalledWith('2026-12-01');
    });

    it('opens on the chosen month and gives the chosen day to the page', async () => {
        const heard = vi.fn();
        render(<Day heard={heard} />);

        fireEvent.click(opener());
        expect(panel()?.textContent).toContain('December 2026');
        fireEvent.click(cell('15'));

        expect(heard).toHaveBeenLastCalledWith('2026-12-15');
        expect(field().value).toBe('2026-12-15');
        await waitFor(() => expect(panel()).toBeNull(), { timeout: 4000 });
    });

    it('does not choose a day outside min and max', () => {
        const heard = vi.fn();
        render(<Day heard={heard} min="2026-12-10" />);

        fireEvent.click(opener());
        fireEvent.click(cell('5'));
        expect(heard).not.toHaveBeenCalled();
    });

    it('closes with Escape without changing the value and gives the keyboard back to the field', async () => {
        render(<Day />);

        fireEvent.click(opener());
        fireEvent.keyDown(document, { key: 'Escape' });
        expect(document.activeElement).toBe(field());
        expect(field().value).toBe('2026-12-27');
        await waitFor(() => expect(panel()).toBeNull(), { timeout: 4000 });
    });

    it('opens and selects a date using the keyboard', async () => {
        const user = userEvent.setup();
        render(<Day />);

        field().focus();
        fireEvent.keyDown(field(), { key: 'ArrowDown', altKey: true });

        const calendar = panel();
        expect(calendar).not.toBeNull();
        expect(document.activeElement).toHaveAttribute(
            'aria-label',
            'Sunday, 27 December 2026',
        );

        await user.keyboard('{ArrowRight}');
        await waitFor(() =>
            expect(document.activeElement).toHaveAttribute(
                'aria-label',
                'Monday, 28 December 2026',
            ),
        );
        await user.keyboard('{Enter}');

        expect(field().value).toBe('2026-12-28');
        await waitFor(() => expect(panel()).toBeNull(), { timeout: 4000 });
    });

    it('leaves other field types alone', () => {
        render(<GlassDate type="text" aria-label="Day" />);

        expect(screen.queryByRole('button')).toBeNull();
        expect(field().type).toBe('text');
    });
});
