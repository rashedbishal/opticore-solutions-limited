import type { FormEvent, ReactNode } from 'react';
import { useForm } from '@inertiajs/react';
import {
    AuthShell,
    OutlineButton,
    PasswordField,
    SubmitButton,
} from '@/components/Auth/AuthShell';

export default function ResetPassword({
    token,
    email,
}: {
    token: string;
    email: string;
}) {
    const form = useForm({
        token,
        email,
        password: '',
        password_confirmation: '',
    });
    const errors = form.errors as Record<string, string | undefined>;

    const submit = (e: FormEvent) => {
        e.preventDefault();
        form.post('/staff/reset-password');
    };

    return (
        <AuthShell title="New password" heading="Choose a new password">
            <form onSubmit={submit} className="space-y-4">
                <PasswordField
                    label="New password"
                    error={errors.password ?? errors.email}
                    name="password"
                    value={form.data.password}
                    onChange={(v) => form.setData('password', v)}
                    placeholder="New password"
                    autoComplete="new-password"
                    autoFocus
                />
                <PasswordField
                    label="New password again"
                    name="password_confirmation"
                    value={form.data.password_confirmation}
                    onChange={(v) => form.setData('password_confirmation', v)}
                    placeholder="New password again"
                    autoComplete="new-password"
                />
                <SubmitButton
                    processing={form.processing}
                    label="Save password"
                    busy="Saving…"
                />
            </form>

            <OutlineButton href="/staff/login">Back to login</OutlineButton>
        </AuthShell>
    );
}

ResetPassword.layout = (page: ReactNode) => <>{page}</>;
