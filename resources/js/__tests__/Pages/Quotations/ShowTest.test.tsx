import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import QuotationShow from '@/pages/Quotations/Show';

const post = vi.fn();

vi.mock('@inertiajs/react', async () => {
    const { inertiaMock } = await import('../../helpers/inertiaMocks');

    return {
        ...inertiaMock,
        router: { post: (...args: unknown[]) => post(...args) },
        usePage: () => ({ props: { errors: {} } }),
    };
});

const version = {
    version: 1,
    currency: 'BDT',
    lines: [
        {
            description: 'Video editing',
            quantity: '20',
            unit_price: '25.00',
            amount: '500.00',
        },
    ],
    subtotal: '500.00',
    discount_percent: '0.00',
    discount_amount: '0.00',
    vat_rate: '15.00',
    vat_amount: '75.00',
    prices_include_vat: false,
    total: '575.00',
    payment_terms: [
        { label: 'Advance', percent: 50, amount: '287.50' },
        { label: 'On delivery', percent: 50, amount: '287.50' },
    ],
    terms: 'Standard terms.',
    notes: null,
    estimated_delivery_days: 7,
    valid_until: '2026-12-23',
};

const quotation = {
    id: 'q1',
    reference: 'QT-2026-00001',
    status: 'sent',
    service: 'Video Editing',
    renewal_requested: false,
    order_reference: null,
};

describe('Client quotation page', () => {
    beforeEach(() => post.mockReset());

    it('shows the price, payment schedule and validity', () => {
        render(<QuotationShow quotation={quotation} version={version} />);

        expect(screen.getByText('575.00')).toBeInTheDocument();
        expect(
            screen.getByText(/Advance: 50% \(287.50 BDT\)/),
        ).toBeInTheDocument();
        expect(screen.getByText(/Valid until 2026-12-23/)).toBeInTheDocument();
    });

    it('approves the whole quotation', async () => {
        const user = userEvent.setup();
        render(<QuotationShow quotation={quotation} version={version} />);

        await user.click(
            screen.getByRole('button', { name: /approve quotation/i }),
        );

        expect(post).toHaveBeenCalledTimes(1);
        expect(post.mock.calls[0][0]).toContain('/quotations/q1/approve');
    });

    it('declines with a reason after confirming', async () => {
        const user = userEvent.setup();
        render(<QuotationShow quotation={quotation} version={version} />);

        await user.click(screen.getByRole('button', { name: /^decline$/i }));
        await user.type(
            screen.getByPlaceholderText(/tell us why/i),
            'Too expensive',
        );
        await user.click(
            screen.getByRole('button', { name: /confirm decline/i }),
        );

        expect(post.mock.calls[0][0]).toContain('/quotations/q1/reject');
        expect(post.mock.calls[0][1]).toEqual({ reason: 'Too expensive' });
    });

    it('offers no decision once it was approved, and shows the order', () => {
        render(
            <QuotationShow
                quotation={{
                    ...quotation,
                    status: 'approved',
                    order_reference: 'SO-2026-00001',
                }}
                version={version}
            />,
        );

        expect(
            screen.queryByRole('button', { name: /approve quotation/i }),
        ).not.toBeInTheDocument();
        expect(screen.getByText(/SO-2026-00001/)).toBeInTheDocument();
    });

    it('offers a renewal request when it has expired', async () => {
        const user = userEvent.setup();
        render(
            <QuotationShow
                quotation={{ ...quotation, status: 'expired' }}
                version={version}
            />,
        );

        await user.click(
            screen.getByRole('button', { name: /ask for a renewal/i }),
        );

        expect(post.mock.calls[0][0]).toContain('/quotations/q1/renew');
    });
});
