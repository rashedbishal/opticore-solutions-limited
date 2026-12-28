import type { FormEventHandler, ReactNode } from 'react';
import { useForm } from '@inertiajs/react';
import LoginScreen from '@/components/Auth/LoginScreen';

export default function StaffLogin() {
    const { data, setData, post, processing, errors } = useForm({
        email: '',
        password: '',
    });

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        post('/staff/login');
    };

    return (
        <LoginScreen
            title="Staff sign in"
            email={data.email}
            password={data.password}
            onEmail={(v) => setData('email', v)}
            onPassword={(v) => setData('password', v)}
            onSubmit={submit}
            processing={processing}
            errors={errors}
            forgotHref="/staff/forgot-password"
            emailLabel="Company email"
        />
    );
}

StaffLogin.layout = (page: ReactNode) => <>{page}</>;
