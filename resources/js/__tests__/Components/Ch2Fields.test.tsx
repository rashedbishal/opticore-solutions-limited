import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { money } from '@/lib/money';
import TwoFactor from '@/pages/Security/TwoFactor';

/* Chapter 2.2 (docs/frontend-redesign/testing/automated/02-components-and-interactions.md): text fields. */

vi.mock('@inertiajs/react', async () => {
    const { inertiaMock, useFormMock } =
        await import('../helpers/inertiaMocks');

    return {
        ...inertiaMock,
        useForm: (initialData: Record<string, unknown>) =>
            useFormMock(initialData),
    };
});

describe('2.2.7 a very large amount is written in full with separators', () => {
    it.each([
        [999999999.99, '999,999,999.99'],
        ['999999999.99', '999,999,999.99'],
        ['1365152.9', '1,365,152.90'],
        [0, '0.00'],
        ['-2500', '-2,500.00'],
    ])('%s → %s', (amount, shown) => {
        expect(money(amount)).toBe(shown);
    });

    it('something that is not a number becomes a dash, never "NaN"', () => {
        expect(money('abc')).toBe('—');
    });
});

describe('2.2.10 a code field asks for the number keyboard', () => {
    it('the code of the two-step set-up', () => {
        render(
            <TwoFactor
                enrolled={false}
                secret="JBSWY3DPEHPK3PXP"
                qr="data:image/png;base64,iVBORw0KGgo="
                required={false}
                is_mother={false}
            />,
        );
        const code = screen.getByLabelText('2. Enter the 6 digits it shows.');
        expect(code).toHaveAttribute('inputmode', 'numeric');
        expect(code).toHaveAttribute('autocomplete', 'one-time-code');
    });
});
