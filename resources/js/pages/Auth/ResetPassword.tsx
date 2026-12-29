import type { FormEvent, ReactNode } from 'react';
import { useForm } from '@inertiajs/react';
import { Mail } from 'lucide-react';
import {
    AuthField,
    AuthShell,
    OutlineButton,
    PasswordField,
    SubmitButton,
} from '@/components/Auth/AuthShell';
import useHydrated from '@/hooks/useHydrated';

export default function ResetPassword({
    token,
    email,
}: {
    token: string;
    email: string;
}) {
    const ready = useHydrated();
    const { data, setData, post, processing, errors } = useForm({
        token: token,
        email: email ?? '',
        password: '',
        password_confirmation: '',
    });

    const submit = (e: FormEvent) => {
        e.preventDefault();
        post('/reset-password');
    };

    return (
        <AuthShell
            title="Reset password"
            heading="New credentials"
            intro="Secure your account with a strong new password."
        >
            <form method="post" onSubmit={submit} className="space-y-4">
                <input type="hidden" name="token" value={data.token} />

                <AuthField
                    icon={<Mail className="h-6 w-6" strokeWidth={1.6} />}
                    label="Email address"
                    error={errors.email}
                    type="email"
                    name="email"
                    value={data.email}
                    onChange={(v) => setData('email', v)}
                    placeholder="Enter your email address"
                    autoComplete="email"
                    autoCapitalize="none"
                    required
                />
                <PasswordField
                    label="New password"
                    error={errors.password}
                    name="password"
                    value={data.password}
                    onChange={(v) => setData('password', v)}
                    placeholder="Enter a new password"
                    autoComplete="new-password"
                    required
                    autoFocus
                />
                <PasswordField
                    label="Confirm new password"
                    error={errors.password_confirmation}
                    name="password_confirmation"
                    value={data.password_confirmation}
                    onChange={(v) => setData('password_confirmation', v)}
                    placeholder="Confirm your new password"
                    autoComplete="new-password"
                    required
                />
                <SubmitButton
                    processing={processing}
                    disabled={!ready}
                    label="Reset password"
                    busy="Updating password…"
                />
            </form>

            <OutlineButton href="/login">Back to login</OutlineButton>
        </AuthShell>
    );
}

ResetPassword.layout = (page: ReactNode) => <>{page}</>;
