import type { FormEvent, ReactNode } from 'react';
import { router, useForm } from '@inertiajs/react';
import {
    AuthShell,
    OutlineButton,
    PasswordField,
    SubmitButton,
} from '@/components/Auth/AuthShell';

export default function PasswordExpired({
    first = false,
}: {
    first?: boolean;
}) {
    const form = useForm({
        current_password: '',
        password: '',
        password_confirmation: '',
    });
    const errors = form.errors as Record<string, string | undefined>;

    const submit = (e: FormEvent) => {
        e.preventDefault();
        form.post('/staff/password-expired');
    };

    return (
        <AuthShell
            title="Change your password"
            heading={
                first
                    ? 'Choose your own password'
                    : 'Time to change your password'
            }
            intro={
                first
                    ? 'HR set your first password, so someone else knows it. Replace it with one only you know.'
                    : 'Passwords are changed every few months to keep accounts safe.'
            }
        >
            <form onSubmit={submit} className="space-y-4">
                <PasswordField
                    label="Current password"
                    error={errors.current_password}
                    name="current_password"
                    value={form.data.current_password}
                    onChange={(v) => form.setData('current_password', v)}
                    placeholder="Current password"
                    autoComplete="current-password"
                    autoFocus
                />
                <PasswordField
                    label="New password"
                    error={errors.password}
                    name="password"
                    value={form.data.password}
                    onChange={(v) => form.setData('password', v)}
                    placeholder="New password"
                    autoComplete="new-password"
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
                    label="Change password"
                    busy="Saving…"
                />
            </form>

            <OutlineButton onClick={() => router.post('/staff/logout')}>
                Sign out
            </OutlineButton>
        </AuthShell>
    );
}

PasswordExpired.layout = (page: ReactNode) => <>{page}</>;
