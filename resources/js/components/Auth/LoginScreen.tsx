import type { FormEventHandler, ReactNode } from 'react';
import { Link } from '@inertiajs/react';
import { ArrowRight, Loader2, Mail, MessageCircle } from 'lucide-react';
import {
    AuthField,
    AuthShell,
    OrLine,
    PasswordField,
    SocialButtons,
} from './AuthShell';

interface LoginScreenProps {
    /** Browser tab title. */
    title: string;
    email: string;
    password: string;
    onEmail: (value: string) => void;
    onPassword: (value: string) => void;
    onSubmit: FormEventHandler<HTMLFormElement>;
    processing: boolean;
    /** Keeps the button off until the page is ready (the client form). */
    waiting?: boolean;
    errors: Record<string, string | undefined>;
    notice?: string;
    /** Client accounts only: Google and Facebook, Sign up and Chat with us. */
    social?: boolean;
    forgotHref?: string;
    emailType?: 'text' | 'email';
    emailLabel?: string;
    emailPlaceholder?: string;
    emailAutoComplete?: string;
    children?: ReactNode;
}

export default function LoginScreen({
    title,
    email,
    password,
    onEmail,
    onPassword,
    onSubmit,
    processing,
    waiting = false,
    errors,
    notice,
    social = false,
    forgotHref,
    emailType = 'email',
    emailLabel = 'Email address',
    emailPlaceholder = 'Enter your email address',
    emailAutoComplete = 'username',
    children,
}: LoginScreenProps) {
    // everything that is not about one field (a locked account, a failed social login)
    const general = Object.entries(errors)
        .filter(([key, text]) => key !== 'email' && key !== 'password' && text)
        .map(([, text]) => text as string);

    return (
        <AuthShell title={title} heading="Login">
            {social && <SocialButtons />}
            {social && (
                <OrLine
                    className="mb-3 sm:mb-5 [@media(max-height:700px)]:mb-2"
                    label="Instead login with your email address"
                />
            )}

            {notice && (
                <p
                    role="status"
                    className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-center text-sm font-medium text-emerald-800"
                >
                    {notice}
                </p>
            )}

            {general.length > 0 && (
                <div
                    role="alert"
                    className="mb-3 space-y-1 rounded-xl border border-red-200 bg-red-50 p-3 text-center text-sm font-medium text-red-800"
                >
                    {general.map((text) => (
                        <p key={text}>{text}</p>
                    ))}
                </div>
            )}

            <form
                method="post"
                onSubmit={onSubmit}
                className="space-y-2.5 sm:space-y-4 [@media(max-height:700px)]:space-y-2"
            >
                <AuthField
                    icon={<Mail className="h-6 w-6" strokeWidth={1.6} />}
                    label={emailLabel}
                    error={errors.email}
                    type={emailType}
                    name="email"
                    value={email}
                    onChange={onEmail}
                    placeholder={emailPlaceholder}
                    autoComplete={emailAutoComplete}
                    autoCapitalize="none"
                    required
                    autoFocus
                />

                <PasswordField
                    error={errors.password}
                    name="password"
                    value={password}
                    onChange={onPassword}
                    placeholder="Enter your password"
                    autoComplete="current-password"
                    required
                >
                    {forgotHref && (
                        <div className="mt-2 text-right">
                            <Link
                                href={forgotHref}
                                className="login-screen__gradient-text inline-block py-1.5 text-sm font-medium hover:opacity-80"
                            >
                                Forgot password?
                            </Link>
                        </div>
                    )}
                </PasswordField>

                <button
                    type="submit"
                    disabled={processing || waiting}
                    className="login-screen__primary"
                >
                    {processing ? (
                        <>
                            <Loader2 className="h-5 w-5 animate-spin" />
                            Logging in…
                        </>
                    ) : (
                        <>
                            Log in
                            <ArrowRight className="h-5 w-5" />
                        </>
                    )}
                </button>
            </form>

            {children}

            {social && (
                <>
                    <OrLine className="my-2.5 sm:my-4 [@media(max-height:700px)]:my-1.5" />

                    <Link href="/register" className="login-screen__secondary">
                        <span className="login-screen__gradient-text">
                            Sign up
                        </span>
                    </Link>

                    <button
                        type="button"
                        disabled
                        className="mx-auto mt-3 flex items-center gap-2 text-base font-semibold text-[#080b3a] opacity-60 disabled:cursor-not-allowed sm:mt-5 sm:text-lg"
                    >
                        <MessageCircle className="h-6 w-6" strokeWidth={1.75} />
                        Chat with us
                    </button>
                </>
            )}
        </AuthShell>
    );
}
