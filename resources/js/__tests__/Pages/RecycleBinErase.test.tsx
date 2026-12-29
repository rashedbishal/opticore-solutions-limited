import { router } from '@inertiajs/react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { askWhy } from '@/lib/ask';
import RecycleBin from '@/pages/Security/RecycleBin';

vi.mock('@inertiajs/react', () => ({
    Head: () => null,
    Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
    router: { post: vi.fn(), delete: vi.fn() },
}));
vi.mock('@/lib/ask', () => ({ askWhy: vi.fn() }));
vi.mock('@/cms-glass/securityLayout', () => ({ securityLayout: null }));

describe('erasing from the recycle bin', () => {
    it('asks again when the reason is too short, and erases only with a real one', async () => {
        vi.mocked(askWhy)
            .mockResolvedValueOnce('no')
            .mockResolvedValueOnce('Created by mistake');
        render(
            <RecycleBin
                records={[
                    {
                        type: 'department',
                        id: '4',
                        kind: 'Department',
                        name: 'Old',
                        deleted: '2026-12-01',
                        erasable: true,
                    },
                ]}
                pages={{ page: 1, last: 1, total: 1 }}
            />,
        );

        fireEvent.click(screen.getByRole('button', { name: 'Erase' }));

        await waitFor(() => expect(router.delete).toHaveBeenCalledOnce());
        expect(askWhy).toHaveBeenCalledTimes(2);
        expect(vi.mocked(askWhy).mock.calls[1][1]?.detail).toContain(
            'too short',
        );
        expect(router.delete).toHaveBeenCalledWith(
            '/screen/recycle-bin/department/4',
            expect.objectContaining({
                data: { reason: 'Created by mistake' },
            }),
        );
    });
});
