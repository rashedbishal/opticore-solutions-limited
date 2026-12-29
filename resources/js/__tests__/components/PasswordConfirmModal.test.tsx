import { router } from '@inertiajs/react';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import PasswordConfirmModal from '@/components/Admin/PasswordConfirmModal';
import { confirmPasswordThen } from '@/lib/confirmPassword';

const listeners: Record<string, (event: unknown) => void> = {};

vi.mock('@inertiajs/react', () => ({
    router: {
        visit: vi.fn(),
        on: vi.fn((name: string, handler: (event: unknown) => void) => {
            listeners[name] = handler;

            return () => {};
        }),
    },
}));

afterEach(() => vi.unstubAllGlobals());

describe('PasswordConfirmModal', () => {
    it('sends the same change again with its own follow-ups, once the password is right', async () => {
        const original = router.visit;
        vi.stubGlobal(
            'fetch',
            vi.fn().mockResolvedValue({ ok: true, status: 200 }),
        );
        render(<PasswordConfirmModal />);
        const onSuccess = vi.fn();
        const options = {
            method: 'post' as const,
            data: { amount: 500 },
            onSuccess,
        };

        act(() => {
            router.visit('/admin/payroll/advances', options);
            listeners.httpException({
                detail: {
                    response: {
                        status: 423,
                        data: { password_confirmation_required: true },
                    },
                },
                preventDefault: () => {},
            });
        });
        await userEvent.type(
            await screen.findByLabelText('Your password'),
            'secret{enter}',
        );

        await waitFor(() => expect(original).toHaveBeenCalledTimes(2));
        expect(vi.mocked(original).mock.calls[1][1]).toMatchObject({
            data: { amount: 500 },
            onSuccess,
        });
    });

    it('runs a download again once the password is confirmed, and not before', async () => {
        const retry = vi.fn();
        vi.stubGlobal(
            'fetch',
            vi
                .fn()
                .mockResolvedValueOnce({ ok: false, status: 422 })
                .mockResolvedValueOnce({ ok: true, status: 200 }),
        );
        render(<PasswordConfirmModal />);

        act(() => confirmPasswordThen(retry));
        await userEvent.type(
            await screen.findByLabelText('Your password'),
            'wrong{enter}',
        );

        expect(await screen.findByRole('alert')).toHaveTextContent(
            'That password is not right.',
        );
        expect(retry).not.toHaveBeenCalled();

        await userEvent.type(screen.getByLabelText('Your password'), '{enter}');

        await waitFor(() => expect(retry).toHaveBeenCalledOnce());
    });
});
