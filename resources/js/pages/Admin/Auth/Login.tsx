import type { FormEventHandler, ReactNode } from 'react';
import { Head, useForm } from '@inertiajs/react';
import LoginScreen from '@/components/Auth/LoginScreen';

export default function Login() {
    const { data, setData, post, processing, errors } = useForm({
        email: '',
        password: '',
    });

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        post('/admin/login');
    };

    return (
        <>
            <Head title="Secure Access" />

            <LoginScreen
                title="Admin sign in"
                email={data.email}
                password={data.password}
                onEmail={(v) => setData('email', v)}
                onPassword={(v) => setData('password', v)}
                onSubmit={submit}
                processing={processing}
                errors={errors}
                emailAutoComplete="off"
            />
        </>
    );
}

Login.layout = (page: ReactNode) => <>{page}</>;
