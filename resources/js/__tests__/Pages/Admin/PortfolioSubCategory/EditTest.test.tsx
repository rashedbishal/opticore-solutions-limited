import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import PortfolioSubCategoryEdit from '@/pages/Admin/PortfolioSubCategory/Edit';

vi.mock('@inertiajs/react', async () => {
    const { inertiaMock, useFormMock } =
        await import('../../../helpers/inertiaMocks');

    return {
        ...inertiaMock,
        useForm: (initialData: Record<string, unknown> = {}) =>
            useFormMock(initialData),
    };
});

const categories = { branding: 'Branding' };
const faqs = [{ question: 'How long does it take?', answer: 'About a week.' }];

const subCategory = {
    id: 1,
    category_slug: 'branding',
    name: 'Logo & Identity',
    slug: 'logo-identity',
    description: 'Custom logo design package',
    meta_title: null,
    meta_description: null,
    og_title: null,
    og_description: null,
    image_url: null,
    image_status: null,
    image_error: null,
    sort_order: 0,
    faqs,
    gallery: [],
};

const emptySubCategory = { ...subCategory, name: '' };

describe('Admin PortfolioSubCategory Edit', () => {
    it('renders without crashing', () => {
        render(
            <PortfolioSubCategoryEdit
                subCategory={subCategory}
                categories={categories}
            />,
        );

        expect(
            screen.getByRole('heading', { name: 'Edit Sub-Category' }),
        ).toBeInTheDocument();
        expect(screen.getByDisplayValue('Logo & Identity')).toBeInTheDocument();
        expect(
            screen.getByRole('button', { name: /update sub-category/i }),
        ).toBeInTheDocument();
    });

    it('updates field values as the user types', async () => {
        const user = userEvent.setup();
        render(
            <PortfolioSubCategoryEdit
                subCategory={subCategory}
                categories={categories}
            />,
        );

        const nameInput = screen.getByDisplayValue('Logo & Identity');

        await user.clear(nameInput);
        await user.type(nameInput, 'Logo & Identity Pro');

        expect(nameInput).toHaveValue('Logo & Identity Pro');
    });

    it('shows a validation error message when submitting with no name', async () => {
        const { container } = render(
            <PortfolioSubCategoryEdit
                subCategory={emptySubCategory}
                categories={categories}
            />,
        );

        const form = container.querySelectorAll('form')[0];
        expect(form).not.toBeUndefined();

        fireEvent.submit(form);

        expect(
            await screen.findByText(/Sub-category name is required\./),
        ).toBeInTheDocument();
    });

    it('saves without asking for the plan fields the form no longer has', () => {
        const { container } = render(
            <PortfolioSubCategoryEdit
                subCategory={subCategory}
                categories={categories}
            />,
        );

        fireEvent.submit(container.querySelectorAll('form')[0]);

        expect(screen.queryByText(/pricing plan/i)).not.toBeInTheDocument();
    });
});
