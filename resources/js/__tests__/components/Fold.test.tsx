import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Fold } from '@/components/UI/Fold';

const section = (name: string) => screen.getByText(name).closest('details')!;

describe('Fold', () => {
    it('opens and closes from its heading', () => {
        render(<Fold summary="More">Inside</Fold>);

        expect(section('More').open).toBe(false);
        fireEvent.click(screen.getByText('More'));
        expect(section('More').open).toBe(true);
        fireEvent.click(screen.getByText('More'));
        expect(section('More').open).toBe(false);
    });

    it('closes the others of its group', () => {
        render(
            <>
                <Fold summary="One" group="faq" defaultOpen>
                    1
                </Fold>
                <Fold summary="Two" group="faq">
                    2
                </Fold>
            </>,
        );

        fireEvent.click(screen.getByText('Two'));
        expect(section('One').open).toBe(false);
        expect(section('Two').open).toBe(true);
    });

    it('stays open when the page draws itself again', () => {
        const { rerender } = render(<Fold summary="More">a</Fold>);

        fireEvent.click(screen.getByText('More'));
        rerender(<Fold summary="More">b</Fold>);
        expect(section('More').open).toBe(true);
    });
});
