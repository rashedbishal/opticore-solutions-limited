import type { FormEvent, ReactNode } from 'react';
import { Link, useForm } from '@inertiajs/react';
import { ArrowRight, Loader2, Mail, MessageCircle, User } from 'lucide-react';
import {
    AuthField,
    AuthShell,
    FieldError,
    OrLine,
    PasswordField,
    SocialButtons,
} from '@/components/Auth/AuthShell';
import useHydrated from '@/hooks/useHydrated';

export default function Register() {
    const ready = useHydrated();
    const { data, setData, post, processing, errors } = useForm({
        name: '',
        email: '',
        password: '',
        password_confirmation: '',
    });

    const submit = (e: FormEvent) => {
        e.preventDefault();
        post('/register');
    };

    return (
        <AuthShell title="Sign up" heading="Sign up" wide>
            <SocialButtons />
            <OrLine
                className="mb-3 sm:mb-5 [@media(max-height:820px)]:mb-2"
                label="Instead sign up with your email address"
            />

            <form
                method="post"
                onSubmit={submit}
                className="space-y-2.5 sm:space-y-4 [@media(max-height:820px)]:space-y-2"
            >
                <div className="grid items-start gap-2.5 sm:grid-cols-2 [@media(max-height:820px)]:gap-2">
                    <AuthField
                        icon={<User className="h-6 w-6" strokeWidth={1.6} />}
                        label="Full name"
                        error={errors.name}
                        type="text"
                        name="name"
                        value={data.name}
                        onChange={(v) => setData('name', v)}
                        placeholder="Enter your full name"
                        autoComplete="name"
                        required
                        autoFocus
                    />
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
                </div>
                <div className="grid items-start gap-2.5 sm:grid-cols-2 [@media(max-height:820px)]:gap-2">
                    <PasswordField
                        error={errors.password}
                        name="password"
                        value={data.password}
                        onChange={(v) => setData('password', v)}
                        placeholder="Create a password"
                        autoComplete="new-password"
                        required
                    />
                    <PasswordField
                        label="Confirm password"
                        error={errors.password_confirmation}
                        name="password_confirmation"
                        value={data.password_confirmation}
                        onChange={(v) => setData('password_confirmation', v)}
                        placeholder="Confirm your password"
                        autoComplete="new-password"
                        required
                    />
                </div>

                <label className="flex cursor-pointer items-start gap-3 px-1 py-1 text-sm text-[#68718a]">
                    <input
                        type="checkbox"
                        required
                        className="mt-0.5 h-5 w-5 shrink-0 rounded border-[#d5d9ee] accent-[#5a59eb]"
                    />
                    <span>
                        I agree to the{' '}
                        <Link
                            href="/terms-conditions"
                            className="login-screen__gradient-text font-medium hover:opacity-80"
                        >
                            Terms
                        </Link>{' '}
                        and{' '}
                        <Link
                            href="/privacy-policy"
                            className="login-screen__gradient-text font-medium hover:opacity-80"
                        >
                            Privacy
                        </Link>
                        .
                    </span>
                </label>
                <FieldError>
                    {(errors as Record<string, string | undefined>).terms}
                </FieldError>

                <button
                    type="submit"
                    disabled={processing || !ready}
                    className="login-screen__primary"
                >
                    {processing ? (
                        <>
                            <Loader2 className="h-5 w-5 animate-spin" />
                            Creating…
                        </>
                    ) : (
                        <>
                            Create account
                            <ArrowRight className="h-5 w-5" />
                        </>
                    )}
                </button>
            </form>

            <OrLine className="my-2.5 sm:my-4 [@media(max-height:820px)]:my-1.5" />

            <Link href="/login" className="login-screen__secondary">
                <span className="login-screen__gradient-text">Log in</span>
            </Link>

            <button
                type="button"
                disabled
                className="mx-auto mt-3 flex items-center gap-2 text-base font-semibold text-[#080b3a] opacity-60 disabled:cursor-not-allowed sm:mt-5 sm:text-lg"
            >
                <MessageCircle className="h-6 w-6" strokeWidth={1.75} />
                Chat with us
            </button>
        </AuthShell>
    );
}

Register.layout = (page: ReactNode) => <>{page}</>;
