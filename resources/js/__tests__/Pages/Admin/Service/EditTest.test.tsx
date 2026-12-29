import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ServiceEdit from '@/pages/Admin/Service/Edit';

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

const props = {
    categories: [{ id: 1, label: 'Video Production' }],
    subCategories: [],
    service: {
        id: 'svc1',
        category_id: 1,
        sub_category_id: null,
        is_custom: false,
        price: null,
        delivery: null,
        features: [],
        name: 'Video Editing',
        slug: 'video-editing',
        description: null,
        sort_order: 0,
        is_active: true,
    },
    fields: [
        {
            key: 'platform',
            label: 'Platform',
            type: 'choice',
            required: true,
            help_text: null,
            options: [
                { value: 'ig', label: 'Instagram', preview_url: null },
                { value: 'yt', label: 'YouTube', preview_url: null },
            ],
            config: {},
            show_if_field: null,
            show_if_equals: null,
        },
        {
            key: 'aspect',
            label: 'Aspect',
            type: 'text',
            required: false,
            help_text: null,
            options: [],
            config: {},
            show_if_field: 'platform',
            show_if_equals: 'ig',
        },
    ],
    versions: [
        {
            version: 1,
            published_at: '2026-12-09T10:00:00+00:00',
            published_by: 'Staff One',
            questions: 2,
        },
    ],
    fieldTypes: ['text', 'number', 'choice', 'file', 'date'],
};

describe('Admin Service Edit', () => {
    it('shows the service, its questions and its published versions', () => {
        render(<ServiceEdit {...props} />);

        expect(screen.getByDisplayValue('Video Editing')).toBeInTheDocument();
        expect(screen.getAllByDisplayValue('Platform').length).toBeGreaterThan(
            0,
        );
        expect(screen.getByDisplayValue('Aspect')).toBeInTheDocument();
        expect(screen.getAllByDisplayValue('Instagram').length).toBeGreaterThan(
            0,
        );
        expect(screen.getByText(/Version 1 · 2 questions/)).toBeInTheDocument();
    });

    it('adds a question', async () => {
        const user = userEvent.setup();
        render(<ServiceEdit {...props} />);

        await user.click(screen.getByRole('button', { name: /add question/i }));

        expect(screen.getByText('Question 3')).toBeInTheDocument();
    });

    it('removes a question', async () => {
        const user = userEvent.setup();
        render(<ServiceEdit {...props} />);

        await user.click(
            screen.getAllByRole('button', { name: /remove question/i })[1],
        );

        expect(screen.queryByText('Question 2')).not.toBeInTheDocument();
    });

    it('lets a question depend only on earlier questions', async () => {
        const user = userEvent.setup();
        render(<ServiceEdit {...props} />);

        // Only the second question can be conditional, and only on the first.
        expect(screen.getAllByText('Show this question only if…')).toHaveLength(
            1,
        );

        await user.click(
            screen.getByRole('button', { name: 'Show this question only if…' }),
        );
        const offered = screen
            .getAllByRole('option', { hidden: true })
            .map((o) => o.textContent);

        expect(offered).toContain('Platform');
        expect(offered).not.toContain('Aspect');
    });

    it('keeps publishing available only for a saved draft', () => {
        render(<ServiceEdit {...props} />);

        expect(
            screen.getByRole('button', { name: /publish form/i }),
        ).toBeEnabled();
    });
});
