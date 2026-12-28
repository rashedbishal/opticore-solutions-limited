import type { ReactNode } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { domMax, LazyMotion } from 'framer-motion';
import { afterEach, describe, expect, it, vi } from 'vitest';
import AdminNotificationBell from '@/components/Admin/AdminNotificationBell';

vi.mock('@inertiajs/react', () => ({
    Link: ({ href, children }: { href: string; children: ReactNode }) => (
        <a href={href}>{children}</a>
    ),
    router: { visit: vi.fn() },
}));

vi.mock('@laravel/echo-react', () => ({ useEcho: vi.fn() }));
vi.mock('@/lib/apiFetch', () => ({
    api: {
        get: vi.fn().mockResolvedValue({
            data: { unread_count: 0, notifications: [] },
        }),
    },
}));

describe('AdminNotificationBell keyboard tabs', () => {
    let area: HTMLDivElement;

    afterEach(() => {
        area?.remove();
    });

    it('3.3.5 reaches and activates a notification tab with the keyboard', async () => {
        const user = userEvent.setup();
        area = document.createElement('div');
        area.className = 'cms-glass';
        document.body.append(area);

        render(
            <LazyMotion features={domMax}>
                <AdminNotificationBell
                    adminId={1}
                    echoReady={false}
                    showSupport
                    showLeads
                    chatCount={0}
                    isOnChatPage={false}
                    chatPagePath="/admin/customer-conversations"
                />
            </LazyMotion>,
            { container: area },
        );

        await waitFor(() => {
            expect(
                screen.getByRole('button', { name: 'Notifications' }),
            ).toBeVisible();
        });
        await user.click(screen.getByRole('button', { name: 'Notifications' }));

        const dialog = await screen.findByRole('dialog', {
            name: 'Notifications',
        });
        await user.tab();
        await user.tab();
        const leadsTab = screen.getByRole('tab', { name: 'Leads' });
        expect(leadsTab).toHaveFocus();
        await user.keyboard('{Enter}');

        expect(leadsTab).toHaveAttribute('aria-selected', 'true');
        expect(
            screen.getByRole('tabpanel', { name: 'Leads' }),
        ).toBeInTheDocument();

        await user.keyboard('{Escape}');
        await waitFor(() => expect(dialog).not.toBeInTheDocument());
    });
});
