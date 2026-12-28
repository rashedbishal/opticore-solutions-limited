import type { FormEvent, ReactNode } from 'react';
import { Link, useForm } from '@inertiajs/react';
import { ShieldCheck } from 'lucide-react';
import {
    AuthField,
    AuthShell,
    Notice,
    SubmitButton,
} from '@/components/Auth/AuthShell';

export default function VerifyEmail({ status }: { status?: string }) {
    const resendForm = useForm({});
    const codeForm = useForm({ code: '' });

    const resend = (e: FormEvent) => {
        e.preventDefault();
        resendForm.post('/email/verification-notification');
    };

    const verify = (e: FormEvent) => {
        e.preventDefault();
        codeForm.post('/email/verify-code');
    };

    return (
        <AuthShell
            title="Verify email"
            heading="Verify email"
            intro="Enter the 6-digit code we emailed you to activate your account. It expires in 10 minutes."
        >
            {status === 'verification-code-sent' && (
                <Notice>A new code has been sent to your email address.</Notice>
            )}

            <form onSubmit={verify} className="space-y-4">
                <AuthField
                    icon={<ShieldCheck className="h-6 w-6" strokeWidth={1.6} />}
                    label="6-digit verification code"
                    error={codeForm.errors.code}
                    type="text"
                    name="code"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    pattern="\d{6}"
                    value={codeForm.data.code}
                    onChange={(v) =>
                        codeForm.setData('code', v.replace(/\D/g, ''))
                    }
                    placeholder="000000"
                    className="text-center text-xl font-bold tracking-[0.4em]"
                    required
                />
                <SubmitButton
                    processing={codeForm.processing}
                    disabled={codeForm.data.code.length !== 6}
                    label="Verify"
                    busy="Checking…"
                />
            </form>

            <form onSubmit={resend} className="mt-3 text-center">
                <button
                    type="submit"
                    disabled={resendForm.processing}
                    className="login-screen__gradient-text py-2 text-sm font-medium hover:opacity-80 disabled:opacity-50"
                >
                    {resendForm.processing ? 'Sending…' : 'Send a new code'}
                </button>
            </form>

            <Link
                href="/logout"
                method="post"
                as="button"
                className="login-screen__secondary mt-2"
            >
                <span className="login-screen__gradient-text">Sign out</span>
            </Link>
        </AuthShell>
    );
}

VerifyEmail.layout = (page: ReactNode) => <>{page}</>;
