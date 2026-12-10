import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import InvoiceShow from '@/pages/Admin/Invoice/Show';

const post = vi.fn();

vi.mock('@inertiajs/react', async () => {
    const { inertiaMock, useFormMock } =
        await import('../../../helpers/inertiaMocks');

    return {
        ...inertiaMock,
        router: { post: (...args: unknown[]) => post(...args) },
        useForm: (initialData: Record<string, unknown>) =>
            useFormMock(initialData),
    };
});

const base = {
    invoice: {
        id: 'i1',
        reference: 'INV-2026-00001',
        label: 'Advance',
        status: 'issued',
        currency: 'BDT',
        amount: '5750.00',
        vat_amount: '750.00',
        paid_amount: '0.00',
        tax_withheld_amount: '0.00',
        outstanding: '5750.00',
        due_on: '2026-12-20',
        issued_at: '2026-12-10T10:00:00+00:00',
        overdue: false,
        company: { name: 'Green Homes Ltd', phone: null },
        order: 'SO-2026-00001',
    },
    payments: [],
    defaultDueDays: 7,
};

describe('Admin invoice page', () => {
    beforeEach(() => post.mockReset());

    it('offers to record a payment with the amount still owed filled in', () => {
        render(<InvoiceShow {...base} />);

        expect(
            screen.getByRole('button', { name: /record payment/i }),
        ).toBeInTheDocument();
        expect(screen.getByDisplayValue('5750.00')).toBeInTheDocument();
    });

    it('asks for the tax certificate only once tax withheld is entered', async () => {
        const user = userEvent.setup();
        render(<InvoiceShow {...base} />);

        expect(
            screen.queryByText(/tax deduction certificate/i),
        ).not.toBeInTheDocument();

        await user.type(
            screen.getByLabelText(/tax the client withheld/i),
            '750',
        );

        expect(
            screen.getByText(/tax deduction certificate/i),
        ).toBeInTheDocument();
    });

    it('lets staff review and issue a draft, with an optional due date', async () => {
        const user = userEvent.setup();
        render(
            <InvoiceShow
                {...base}
                invoice={{
                    ...base.invoice,
                    status: 'draft',
                    reference: null,
                    due_on: null,
                }}
            />,
        );

        expect(
            screen.queryByRole('button', { name: /record payment/i }),
        ).not.toBeInTheDocument();

        await user.click(
            screen.getByRole('button', { name: /issue invoice/i }),
        );

        expect(post.mock.calls[0][0]).toContain('/admin/invoices/i1/issue');
        expect(post.mock.calls[0][1]).toEqual({});
    });

    it('shows no actions on a paid invoice, only its payments', () => {
        render(
            <InvoiceShow
                {...base}
                invoice={{
                    ...base.invoice,
                    status: 'paid',
                    outstanding: '0.00',
                }}
                payments={[
                    {
                        id: 'p1',
                        receipt: 'REC-2026-00001',
                        method: 'cash',
                        amount: '5750.00',
                        tax_withheld: '0.00',
                        received_on: '2026-12-11',
                        note: null,
                        has_certificate: false,
                        recorded_by: 'Accounts',
                    },
                ]}
            />,
        );

        expect(
            screen.queryByRole('button', { name: /record payment/i }),
        ).not.toBeInTheDocument();
        expect(
            screen.queryByRole('button', { name: /issue invoice/i }),
        ).not.toBeInTheDocument();
        expect(screen.getByText(/REC-2026-00001/)).toBeInTheDocument();
    });
});
