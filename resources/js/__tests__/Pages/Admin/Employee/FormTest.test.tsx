import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import EmployeeForm from '@/pages/Admin/Employee/Form';
import OrganisationIndex from '@/pages/Admin/Organisation/Index';
import { chooseGlassOption } from '../../../helpers/glassSelect';

const put = vi.fn();

vi.mock('@inertiajs/react', async () => {
    const { inertiaMock, useFormMock } =
        await import('../../../helpers/inertiaMocks');

    return {
        ...inertiaMock,
        router: {
            put: (...a: unknown[]) => put(...a),
            post: vi.fn(),
            delete: vi.fn(),
        },
        useForm: (initialData: Record<string, unknown>) =>
            useFormMock(initialData),
    };
});

const choices = {
    departments: [{ id: 1, name: 'Video' }],
    designations: [{ id: 1, name: 'Editor', department_id: null }],
    employmentTypes: [{ id: 1, name: 'Full-time' }],
    bloodGroups: ['A+', 'O+'],
    colleagues: [{ id: 7, name: 'Karim', code: 'OPT-7' }],
};

const employee = {
    id: 3,
    email: 'rahim@opticore.test',
    employee_code: 'OPT-0100',
    full_name: 'Rahim Khan',
    personal_email: null,
    phone: null,
    present_address: null,
    permanent_address: null,
    date_of_birth: null,
    nid_hint: '••••0123',
    blood_group: null,
    emergency_contact_name: null,
    emergency_contact_phone: null,
    department_id: 1,
    designation_id: 1,
    employment_type_id: 1,
    reports_to_employee_id: null,
    secondary_manager_ids: [],
    joined_on: '2026-01-05',
    probation_ends_on: null,
    status: 'active',
    is_team_leader: true,
};

describe('Employee form', () => {
    it('asks for a sign-in email and first password when adding', () => {
        render(<EmployeeForm employee={null} {...choices} />);

        expect(screen.getByLabelText(/company email/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/first password/i)).toBeInTheDocument();
        expect(
            screen.getByRole('button', { name: /add employee/i }),
        ).toBeInTheDocument();
    });

    it('shows the saved login read-only and only the last digits of the NID when editing', () => {
        render(<EmployeeForm employee={employee} {...choices} />);

        expect(screen.getByText('rahim@opticore.test')).toBeInTheDocument();
        expect(
            screen.queryByLabelText(/first password/i),
        ).not.toBeInTheDocument();
        expect(screen.getByLabelText(/saved: ••••0123/i)).toHaveValue('');
        expect(screen.getByText('Team Leader')).toBeInTheDocument();
    });

    it('lets HR pick extra managers', async () => {
        const user = userEvent.setup();
        render(<EmployeeForm employee={employee} {...choices} />);

        const box = screen.getByRole('checkbox', { name: 'Karim' });
        await user.click(box);

        expect(box).toBeChecked();
    });
});

describe('Departments and job titles', () => {
    const props = {
        departments: [
            {
                id: 1,
                name: 'Video',
                is_active: true,
                employees: 2,
                team_leader_id: null,
                team_leader: null,
                candidates: [{ id: 7, name: 'Karim' }],
            },
            {
                id: 2,
                name: 'Design',
                is_active: true,
                employees: 1,
                team_leader_id: 9,
                team_leader: 'Tania',
                candidates: [{ id: 9, name: 'Tania' }],
            },
        ],
        designations: [{ id: 1, name: 'Editor', employees_count: 2 }],
        employmentTypes: [{ id: 1, name: 'Full-time', employees_count: 3 }],
    };

    beforeEach(() => put.mockReset());

    it('warns about a department that has no Team Leader', () => {
        render(<OrganisationIndex {...props} />);

        expect(screen.getAllByText(/has no Team Leader yet/i)).toHaveLength(1);
    });

    it('saves a department with the chosen Team Leader', async () => {
        const user = userEvent.setup();
        render(<OrganisationIndex {...props} />);

        await chooseGlassOption(
            user,
            // each department's Team Leader field names its department
            screen.getByLabelText('Video: Team Leader', {
                selector: '#leader_1',
            }),
            'Karim',
        );
        await user.click(screen.getAllByRole('button', { name: 'Save' })[0]);

        expect(put).toHaveBeenCalledTimes(1);
        expect(put.mock.calls[0][1]).toEqual({
            name: 'Video',
            is_active: true,
            team_leader_employee_id: '7',
        });
    });
});
