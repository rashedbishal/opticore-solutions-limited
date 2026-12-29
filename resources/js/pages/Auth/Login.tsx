import type { ReactNode } from 'react';
import { useForm } from '@inertiajs/react';
import LoginScreen from '@/components/Auth/LoginScreen';
import useHydrated from '@/hooks/useHydrated';

export default function Login({ status }: { status?: string }) {
    const ready = useHydrated();
    const { data, setData, post, transform, processing, errors } = useForm({
        email: '',
        password: '',
        remember: false,
    });

    const submit = (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        // the browser can fill the fields before the page is ready, without
        // telling React: send what the boxes really hold
        const typed = new FormData(e.currentTarget);
        transform((form) => ({
            ...form,
            email: String(typed.get('email') ?? form.email),
            password: String(typed.get('password') ?? form.password),
        }));
        post('/login');
    };

    return (
        <LoginScreen
            title="Sign in"
            email={data.email}
            password={data.password}
            onEmail={(v) => setData('email', v)}
            onPassword={(v) => setData('password', v)}
            onSubmit={submit}
            processing={processing}
            waiting={!ready}
            errors={errors as Record<string, string | undefined>}
            notice={status}
            social
            forgotHref="/forgot-password"
            emailType="text"
            emailLabel="Email or username"
        />
    );
}

Login.layout = (page: ReactNode) => <>{page}</>;
