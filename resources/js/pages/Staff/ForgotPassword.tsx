import type { FormEvent, ReactNode } from 'react';
import { useForm, usePage } from '@inertiajs/react';
import { Mail } from 'lucide-react';
import {
    AuthField,
    AuthShell,
    Notice,
    OutlineButton,
    SubmitButton,
} from '@/components/Auth/AuthShell';

export default function ForgotPassword() {
    const form = useForm({ email: '' });
    const flash = usePage().props.flash as { success?: string } | undefined;

    const submit = (e: FormEvent) => {
        e.preventDefault();
        form.post('/staff/forgot-password');
    };

    return (
        <AuthShell
            title="Forgot password"
            heading="Forgot your password?"
            intro="Your company email"
        >
            {flash?.success && <Notice>{flash.success}</Notice>}

            <form onSubmit={submit} className="space-y-4">
                <AuthField
                    icon={<Mail className="h-6 w-6" strokeWidth={1.6} />}
                    label="Your company email"
                    error={form.errors.email}
                    type="email"
                    name="email"
                    value={form.data.email}
                    onChange={(v) => form.setData('email', v)}
                    placeholder="Enter your company email"
                    autoComplete="username"
                    autoCapitalize="none"
                    required
                    autoFocus
                />
                <SubmitButton
                    processing={form.processing}
                    label="Email me a link"
                    busy="Sending…"
                />
            </form>

            <OutlineButton href="/staff/login">Back to login</OutlineButton>
        </AuthShell>
    );
}

ForgotPassword.layout = (page: ReactNode) => <>{page}</>;
