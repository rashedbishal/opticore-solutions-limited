import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import OrderDraftShow from '@/pages/OrderDrafts/Show';
import { chooseGlassOption } from '../../helpers/glassSelect';

const put = vi.fn();

vi.mock('@/lib/apiFetch', () => ({
    api: { put: (...args: unknown[]) => put(...args) },
}));

vi.mock('@inertiajs/react', async () => {
    const { inertiaMock } = await import('../../helpers/inertiaMocks');

    return { ...inertiaMock };
});

const props = {
    draft: {
        id: 'd1',
        service: 'Video Editing',
        answers: {},
        last_saved_at: '2026-12-09T10:00:00+00:00',
        expires_at: '2027-01-08T10:00:00+00:00',
    },
    form: {
        fields: [
            {
                key: 'platform',
                label: 'Platform',
                type: 'choice' as const,
                required: true,
                help_text: null,
                options: [
                    { value: 'ig', label: 'Instagram' },
                    { value: 'yt', label: 'YouTube' },
                ],
                config: {},
                show_if: null,
            },
            {
                key: 'aspect',
                label: 'Aspect',
                type: 'text' as const,
                required: false,
                help_text: null,
                options: [],
                config: {},
                show_if: { field: 'platform', equals: 'ig' },
            },
        ],
    },
    droppedAnswers: [],
};

describe('Order draft page', () => {
    beforeEach(() => {
        put.mockReset();
        put.mockResolvedValue({ data: { saved: true }, status: 200 });
    });

    it('shows only the questions that apply', async () => {
        const user = userEvent.setup();
        render(<OrderDraftShow {...props} />);

        expect(screen.getByLabelText(/Platform/)).toBeInTheDocument();
        expect(screen.queryByLabelText(/Aspect/)).not.toBeInTheDocument();

        await chooseGlassOption(
            user,
            screen.getByLabelText(/Platform/),
            'Instagram',
        );

        expect(screen.getByLabelText(/Aspect/)).toBeInTheDocument();
    });

    it('saves automatically after the last change', async () => {
        vi.useFakeTimers({ shouldAdvanceTime: true });
        const user = userEvent.setup({
            advanceTimers: vi.advanceTimersByTime,
        });
        render(<OrderDraftShow {...props} />);

        await chooseGlassOption(
            user,
            screen.getByLabelText(/Platform/),
            'YouTube',
        );
        expect(put).not.toHaveBeenCalled();

        await act(async () => {
            await vi.advanceTimersByTimeAsync(900);
        });

        expect(put).toHaveBeenCalledTimes(1);
        expect(put.mock.calls[0][1]).toEqual({ answers: { platform: 'yt' } });
        expect(screen.getByRole('status')).toHaveTextContent(
            'All changes saved',
        );
        vi.useRealTimers();
    });

    it('tells the client which earlier answers must be filled in again', () => {
        render(<OrderDraftShow {...props} droppedAnswers={['platform']} />);

        expect(
            screen.getByText(/Please fill in these questions again/),
        ).toHaveTextContent('Platform');
    });
});
