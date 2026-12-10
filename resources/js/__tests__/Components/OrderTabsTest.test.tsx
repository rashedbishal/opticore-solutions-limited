import { render, screen } from '@testing-library/react';
import OrderTabs from '@/components/Orders/OrderTabs';
import { isOrderAreaUrl } from '@/lib/site';

let currentUrl = '/order-drafts';

vi.mock('@inertiajs/react', async () => {
    const { inertiaMock } = await import('../helpers/inertiaMocks');

    return { ...inertiaMock, usePage: () => ({ url: currentUrl, props: {} }) };
});

describe('Order tabs', () => {
    it('shows the three ordering pages', () => {
        render(<OrderTabs />);

        expect(
            screen.getByRole('link', { name: 'Start an order' }),
        ).toHaveAttribute('href', '/order-drafts');
        expect(
            screen.getByRole('link', { name: 'My requests' }),
        ).toHaveAttribute('href', '/order-requests');
        expect(
            screen.getByRole('link', { name: 'My quotations' }),
        ).toHaveAttribute('href', '/quotations');
    });

    it('marks the page the client is on, including pages inside it', () => {
        currentUrl = '/quotations/abc123';
        render(<OrderTabs />);

        expect(
            screen.getByRole('link', { name: 'My quotations' }),
        ).toHaveAttribute('aria-current', 'page');
        expect(
            screen.getByRole('link', { name: 'My requests' }),
        ).not.toHaveAttribute('aria-current');
    });
});

describe('isOrderAreaUrl', () => {
    it('recognises the ordering pages only', () => {
        expect(isOrderAreaUrl('/order-drafts')).toBe(true);
        expect(isOrderAreaUrl('/order-drafts/01abc')).toBe(true);
        expect(isOrderAreaUrl('/quotations/01abc/pdf')).toBe(true);
        expect(isOrderAreaUrl('/order-requests')).toBe(true);
        expect(isOrderAreaUrl('/invoices/01abc')).toBe(true);
        expect(isOrderAreaUrl('/orders/12/invoice')).toBe(false);
        expect(isOrderAreaUrl('/portfolio')).toBe(false);
        expect(isOrderAreaUrl('/quotations-archive')).toBe(false);
    });
});
