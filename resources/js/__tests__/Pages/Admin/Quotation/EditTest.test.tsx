import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import QuotationEdit from '@/pages/Admin/Quotation/Edit';

vi.mock('@inertiajs/react', async () => {
    const { inertiaMock, useFormMock } =
        await import('../../../helpers/inertiaMocks');

    return {
        ...inertiaMock,
        router: { post: vi.fn() },
        useForm: (initialData: Record<string, unknown>) =>
            useFormMock(initialData),
    };
});

const defaults = {
    currencies: ['BDT', 'USD'],
    vat_rate: 15,
    prices_include_vat: false,
    valid_days: 14,
    terms: 'Standard terms.',
    max_discount_percent: 10,
    approval_over_amount: { BDT: 500000, USD: 5000 },
};

const orderRequest = {
    id: 'r1',
    reference: 'REQ-2026-00001',
    service: 'Video Editing',
    company: 'Green Homes Ltd',
    summary: [{ label: 'Platform', answer: 'Instagram' }],
};

const version = {
    version: 1,
    currency: 'BDT',
    lines: [
        {
            description: 'Editing',
            quantity: '20',
            unit_price: '25.00',
            amount: '500.00',
        },
    ],
    discount_percent: '0.00',
    vat_rate: '15.00',
    prices_include_vat: false,
    payment_terms: [{ label: 'Full payment', percent: 100 }],
    terms: 'Standard terms.',
    notes: null,
    estimated_delivery_days: null,
    valid_days: 14,
    subtotal: '500.00',
    discount_amount: '0.00',
    vat_amount: '75.00',
    total: '575.00',
    sent_at: null,
    valid_until: null,
};

const quotation = {
    id: 'q1',
    reference: 'QT-2026-00001',
    status: 'draft',
    current_version: 1,
    created_by: 'Sadia',
    rejection_reason: null,
    renewal_requested: false,
    service_order: null,
};

const base = {
    orderRequest,
    quotation,
    version,
    versions: [],
    approval: null,
    defaults,
};

describe('Admin Quotation Edit', () => {
    it('shows the client request and the saved totals of a draft', () => {
        render(<QuotationEdit {...base} />);

        expect(screen.getByText('Instagram')).toBeInTheDocument();
        expect(screen.getByText('575.00')).toBeInTheDocument();
        expect(
            screen.getByRole('button', { name: /save draft/i }),
        ).toBeInTheDocument();
        expect(
            screen.getByRole('button', { name: /send to client/i }),
        ).toBeInTheDocument();
    });

    it('adds and removes price lines on a draft', async () => {
        const user = userEvent.setup();
        render(<QuotationEdit {...base} />);

        await user.click(screen.getByRole('button', { name: /add a line/i }));
        expect(screen.getByLabelText('Line 2 description')).toBeInTheDocument();

        await user.click(
            screen.getByRole('button', { name: /remove line 2/i }),
        );
        expect(
            screen.queryByLabelText('Line 2 description'),
        ).not.toBeInTheDocument();
    });

    it('warns when the payment schedule does not add up to 100%', async () => {
        const user = userEvent.setup();
        render(<QuotationEdit {...base} />);

        await user.click(
            screen.getByRole('button', { name: /add a payment/i }),
        );

        expect(screen.getByText(/Adds up to 100%/)).toBeInTheDocument();
        const percent = screen.getByLabelText('Payment 2 percent');
        await user.clear(percent);
        await user.type(percent, '10');

        expect(screen.getByText(/Adds up to 110%/)).toBeInTheDocument();
    });

    it('locks the figures once the quotation is sent and offers a new version', () => {
        render(
            <QuotationEdit
                {...base}
                quotation={{ ...quotation, status: 'sent' }}
                version={{
                    ...version,
                    sent_at: '2026-12-09T10:00:00+00:00',
                    valid_until: '2026-12-23',
                }}
            />,
        );

        expect(screen.getByLabelText('Line 1 description')).toBeDisabled();
        expect(
            screen.queryByRole('button', { name: /save draft/i }),
        ).not.toBeInTheDocument();
        expect(
            screen.getByRole('button', { name: /start a new version/i }),
        ).toBeInTheDocument();
        expect(
            screen.getByRole('button', { name: /save wording/i }),
        ).toBeInTheDocument();
    });

    it('shows approve and reject only to someone who can decide', () => {
        const approval = {
            status: 'pending',
            reason: 'Discount 20%',
            can_decide: true,
            decisions: [],
        };

        const { rerender } = render(
            <QuotationEdit
                {...base}
                quotation={{ ...quotation, status: 'pending_approval' }}
                approval={approval}
            />,
        );
        expect(
            screen.getByRole('button', { name: 'Approve' }),
        ).toBeInTheDocument();

        rerender(
            <QuotationEdit
                {...base}
                quotation={{ ...quotation, status: 'pending_approval' }}
                approval={{ ...approval, can_decide: false }}
            />,
        );
        expect(
            screen.queryByRole('button', { name: 'Approve' }),
        ).not.toBeInTheDocument();
    });
});
