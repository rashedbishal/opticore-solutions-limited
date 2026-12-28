import type { FormEvent, ReactNode } from 'react';
import { useForm } from '@inertiajs/react';
import { Mail } from 'lucide-react';
import {
    AuthField,
    AuthShell,
    Notice,
    OutlineButton,
    SubmitButton,
} from '@/components/Auth/AuthShell';
import useHydrated from '@/hooks/useHydrated';

export default function ForgotPassword({ status }: { status?: string }) {
    const ready = useHydrated();
    const { data, setData, post, processing, errors } = useForm({
        email: '',
    });

    const submit = (e: FormEvent) => {
        e.preventDefault();
        post('/forgot-password');
    };

    return (
        <AuthShell
            title="Forgot password"
            heading="Recover access"
            intro="Enter your email and we'll send you a secure reset link."
        >
            {status && <Notice>{status}</Notice>}

            <form method="post" onSubmit={submit} className="space-y-4">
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
                    autoFocus
                />
                <SubmitButton
                    processing={processing}
                    disabled={!ready}
                    label="Send reset link"
                    busy="Sending link…"
                />
            </form>

            <OutlineButton href="/login">Back to login</OutlineButton>
        </AuthShell>
    );
}

ForgotPassword.layout = (page: ReactNode) => <>{page}</>;
