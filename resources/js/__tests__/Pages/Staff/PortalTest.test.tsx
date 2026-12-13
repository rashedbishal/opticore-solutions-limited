import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import StaffHome from '@/pages/Staff/Home';
import StaffLogin from '@/pages/Staff/Login';
import StaffProfile from '@/pages/Staff/Profile';

vi.mock('@inertiajs/react', async () => {
    const { inertiaMock, useFormMock } =
        await import('../../helpers/inertiaMocks');

    return {
        ...inertiaMock,
        usePage: () => ({ url: '/staff', props: {} }),
        useForm: (initialData: Record<string, unknown>) =>
            useFormMock(initialData),
    };
});

const employee = {
    name: 'Nila Das',
    code: 'OPT-2',
    department: 'Video',
    designation: 'Editor',
    type: 'Full-time',
    joined_on: '2026-01-05',
    is_team_leader: false,
    manager: 'Karim Boss',
    secondary_managers: [],
    team: [],
};

describe('Staff sign in', () => {
    it('asks for the company email and password', () => {
        render(<StaffLogin />);

        expect(screen.getByLabelText('Company email')).toBeInTheDocument();
        expect(screen.getByLabelText('Password')).toHaveAttribute(
            'type',
            'password',
        );
        expect(
            screen.getByRole('button', { name: /sign in/i }),
        ).toBeInTheDocument();
    });
});

describe('Staff home', () => {
    it('greets the employee and shows who they report to', () => {
        render(
            <StaffHome
                employee={employee}
                links={{ cms: false, meals: false }}
            />,
        );

        expect(screen.getByText('Hello, Nila Das')).toBeInTheDocument();
        expect(screen.getByText('Karim Boss')).toBeInTheDocument();
        expect(screen.queryByText('Your tools')).not.toBeInTheDocument();
    });

    it('shows a Team Leader their team and offers tools only when they have access', () => {
        render(
            <StaffHome
                employee={{
                    ...employee,
                    is_team_leader: true,
                    team: [{ name: 'Tom' }],
                }}
                links={{ cms: true, meals: true }}
            />,
        );

        expect(screen.getByText('Your team')).toBeInTheDocument();
        expect(screen.getByText('Tom')).toBeInTheDocument();
        expect(
            screen.getByRole('link', { name: /open the admin panel/i }),
        ).toHaveAttribute('href', '/admin');
        expect(
            screen.getByRole('link', { name: /office lunch/i }),
        ).toBeInTheDocument();
    });
});

describe('Staff profile', () => {
    const profile = {
        name: 'Nila Das',
        code: 'OPT-2',
        email: 'nila@opticore.test',
        department: 'Video',
        designation: 'Editor',
        phone: '01711111111',
        personal_email: null,
        present_address: null,
        permanent_address: null,
        emergency_contact_name: null,
        emergency_contact_phone: null,
        nid_hint: '••••0123',
    };

    it('shows the fixed details as text and the contact details as editable fields', async () => {
        const user = userEvent.setup();
        render(<StaffProfile profile={profile} />);

        expect(screen.getByText('••••0123')).toBeInTheDocument();
        expect(
            screen.getByText('To change these, ask HR.'),
        ).toBeInTheDocument();
        expect(screen.queryByLabelText('Name')).not.toBeInTheDocument();

        const phone = screen.getByLabelText('Phone');
        await user.clear(phone);
        await user.type(phone, '01800000000');

        expect(phone).toHaveValue('01800000000');
    });
});
