import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ServiceDetail from '@/start-services/ServiceDetail';

vi.mock('@inertiajs/react', () => ({
    Link: ({ children, ...rest }: { children: React.ReactNode }) => (
        <a {...rest}>{children}</a>
    ),
}));
vi.mock('@/start-services/WaveBackdrop', () => ({ WaveBackdrop: () => null }));
vi.mock('@/start-services/Gallery', () => ({ Gallery: () => null }));
vi.mock('@/start-services/PayFooter', () => ({ PayFooter: () => null }));
vi.mock('@/start-services/Search', () => ({ Search: () => null }));
vi.mock('@/start-services/ServicesUserMenu', () => ({
    ServicesUserMenu: () => null,
}));
vi.mock('@/start-services/useHeaderGlass', () => ({
    useHeaderGlass: () => {},
}));
vi.mock('@/start-services/useSmoothScroll', () => ({
    useSmoothScroll: () => {},
}));
vi.mock('@/start-services/art', () => ({ Art: () => null }));

/**
 * Choose sends a visitor to the checkout (or to log in first) with a full page load. Pressing Back brings the page back
 * frozen as it was, so the button must not stay on "Opening…" with every other Choose disabled.
 */
const category = {
    slug: 'creative-design',
    name: 'Creative Design',
    items: [
        { slug: 'logo-design', name: 'Logo Design', line: 'x' },
        { slug: 'brand-identity', name: 'Brand Identity', line: 'y' },
    ],
} as never;
const service = {
    slug: 'logo-design',
    name: 'Logo Design',
    line: 'x',
    overview: 'x',
    includes: [],
    faqs: [],
    packages: [
        {
            slug: 'basic',
            name: 'Basic',
            summary: 's',
            price: '25',
            delivery: '3 days',
            features: ['a'],
            custom: false,
        },
        {
            slug: 'premium',
            name: 'Premium',
            summary: 's',
            price: '237',
            delivery: '10 days',
            features: ['b'],
            custom: false,
        },
    ],
};

describe('choosing a package', () => {
    const assign = vi.fn();

    beforeEach(() => {
        assign.mockClear();
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        Object.defineProperty(window, 'top', {
            configurable: true,
            value: { location: { assign } },
        });
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    const draw = () =>
        render(
            <ServiceDetail
                category={category}
                position={0}
                service={service}
                steps={[]}
                gallery={[]}
                search={[]}
            />,
        );

    it('shows Opening… and leaves for the checkout', () => {
        draw();
        fireEvent.click(screen.getByRole('button', { name: 'Choose Premium' }));

        expect(assign).toHaveBeenCalledWith(
            '/services/creative-design/logo-design/premium/checkout',
        );
        expect(
            screen.getByRole('button', { name: 'Choose Premium' }).textContent,
        ).toBe('Opening…');
        expect(
            (
                screen.getByRole('button', {
                    name: 'Choose Basic',
                }) as HTMLButtonElement
            ).disabled,
        ).toBe(true);
    });

    it('is fresh again when the browser brings the page back with Back', () => {
        draw();
        fireEvent.click(screen.getByRole('button', { name: 'Choose Premium' }));

        act(() => {
            window.dispatchEvent(
                Object.assign(new Event('pageshow'), { persisted: true }),
            );
        });

        expect(
            screen.getByRole('button', { name: 'Choose Premium' }).textContent,
        ).toBe('Choose');
        expect(
            (
                screen.getByRole('button', {
                    name: 'Choose Basic',
                }) as HTMLButtonElement
            ).disabled,
        ).toBe(false);
    });

    it('does not reset on a normal first load of the page', () => {
        draw();
        fireEvent.click(screen.getByRole('button', { name: 'Choose Premium' }));

        act(() => {
            window.dispatchEvent(
                Object.assign(new Event('pageshow'), { persisted: false }),
            );
        });

        expect(
            screen.getByRole('button', { name: 'Choose Premium' }).textContent,
        ).toBe('Opening…');
    });

    it('frees the buttons after ten seconds if the next page never comes', () => {
        draw();
        fireEvent.click(screen.getByRole('button', { name: 'Choose Premium' }));

        act(() => {
            vi.advanceTimersByTime(10_000);
        });

        expect(
            screen.getByRole('button', { name: 'Choose Premium' }).textContent,
        ).toBe('Choose');
    });

    it('fetches the next service page while the pointer rests on it (the click then shows it at once)', () => {
        draw();

        const kin = document.querySelector<HTMLAnchorElement>(
            'a[href="/services/creative-design/brand-identity"]',
        );

        expect(kin).not.toBeNull();
        expect(kin?.getAttribute('prefetch')).toBe('hover');
        expect(kin?.getAttribute('cachefor')).toBe('1m');
    });
});
