import type { InputHTMLAttributes, ReactNode } from 'react';
import { Head, Link } from '@inertiajs/react';
import {
    ArrowRight,
    CircleHelp,
    Eye,
    EyeOff,
    Loader2,
    Lock,
} from 'lucide-react';
import { useState } from 'react';
import '../../../css/login-screen.css';

/** The shared frame of the sign-in and registration screens: shapes, logo, help button, card with its heading. */
export function AuthShell({
    title,
    heading,
    intro,
    wide = false,
    children,
}: {
    /** The browser tab title. */
    title: string;
    /** The visible heading at the top of the card. */
    heading: string;
    /** A sentence under the heading. */
    intro?: string;
    /** A longer form: a wider card for two fields to a row, and less air on a short screen. */
    wide?: boolean;
    children: ReactNode;
}) {
    return (
        <div className="login-screen" data-wide={wide || undefined}>
            <Head>
                <title>{title}</title>
                <meta name="robots" content="noindex, nofollow" />
            </Head>

            <span className="login-screen__shape login-screen__shape--tl" />
            <span className="login-screen__shape login-screen__shape--tl2" />
            <span className="login-screen__shape login-screen__shape--br" />
            <span className="login-screen__shape login-screen__shape--br2" />

            <header className="relative z-10 flex items-center justify-between px-5 py-2 sm:px-10 sm:py-5">
                <Link href="/" aria-label="Opticore Solutions, home">
                    <img
                        src="/images/logo/opticore-logo.png"
                        alt="Opticore Solutions"
                        width={156}
                        height={42}
                        className="block h-8 w-auto sm:h-12"
                    />
                </Link>
                <button
                    type="button"
                    disabled
                    aria-label="Help (not available yet)"
                    className="rounded-full p-1 text-[#080b3a] opacity-60 disabled:cursor-not-allowed"
                >
                    <CircleHelp className="h-8 w-8" strokeWidth={1.75} />
                </button>
            </header>

            <main className="relative z-10 flex flex-1 items-center justify-center px-4 pt-0 pb-4 sm:pt-2 sm:pb-10 lg:justify-end lg:pr-[9vw]">
                <div className="login-screen__card">
                    <h1 className="mb-3 text-center text-xl font-bold text-[#080b3a] sm:mb-5 sm:text-2xl">
                        {heading}
                    </h1>
                    {intro && (
                        <p className="-mt-1 mb-4 text-center text-sm text-[#68718a] [@media(max-height:700px)]:mb-2">
                            {intro}
                        </p>
                    )}
                    {children}
                </div>
            </main>
        </div>
    );
}

function Facebook() {
    return (
        <svg
            className="h-6 w-6"
            viewBox="0 0 24 24"
            fill="#1877F2"
            aria-hidden="true"
        >
            <path d="M22 12c0-5.52-4.48-10-10-10S2 6.48 2 12c0 4.84 3.44 8.87 8 9.8V15H8v-3h2V9.5C10 7.57 11.57 6 13.5 6H16v3h-2c-.55 0-1 .45-1 1v2h3l-.5 3H13v6.8c4.56-.93 8-4.96 8-9.8z" />
        </svg>
    );
}

/** Google and Facebook icons, side by side. */
export function SocialButtons() {
    return (
        <div className="mb-3 flex gap-3 sm:mb-5 [@media(max-height:700px)]:mb-2">
            <a
                href="/auth/google/redirect"
                className="login-screen__social"
                aria-label="Continue with Google"
            >
                <img
                    src="/images/icons/google.svg"
                    alt=""
                    width={24}
                    height={24}
                    className="h-6 w-6"
                    decoding="async"
                />
            </a>
            <a
                href="/auth/facebook/redirect"
                className="login-screen__social"
                aria-label="Continue with Facebook"
            >
                <Facebook />
            </a>
        </div>
    );
}

export function OrLine({
    className,
    label = 'OR',
}: {
    className: string;
    label?: string;
}) {
    return (
        <div
            className={`flex items-center gap-4 text-sm font-semibold text-[#68718a] ${className}`}
        >
            <span className="h-px flex-1 bg-[#e3e5f3]" />
            {label}
            <span className="h-px flex-1 bg-[#e3e5f3]" />
        </div>
    );
}

export function FieldError({ children }: { children?: string }) {
    if (!children) {
        return null;
    }

    return <p className="mt-1.5 ml-2 text-sm text-red-700">{children}</p>;
}

type FieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange'> & {
    icon: ReactNode;
    label: string;
    error?: string;
    onChange: (value: string) => void;
};

/** One text box of the card: icon, hidden label, input, error under it. */
export function AuthField({
    icon,
    label,
    error,
    onChange,
    ...input
}: FieldProps) {
    return (
        <div>
            <label
                className="login-screen__field"
                data-invalid={Boolean(error)}
            >
                <span className="shrink-0" aria-hidden="true">
                    {icon}
                </span>
                <span className="sr-only">{label}</span>
                <input
                    {...input}
                    onChange={(e) => onChange(e.target.value)}
                    aria-invalid={Boolean(error)}
                />
            </label>
            <FieldError>{error}</FieldError>
        </div>
    );
}

/** Password box with the show/hide eye. `children` goes under it (the forgot link). */
export function PasswordField({
    label = 'Password',
    error,
    onChange,
    children,
    ...input
}: Omit<FieldProps, 'icon' | 'label' | 'type'> & {
    label?: string;
    children?: ReactNode;
}) {
    const [show, setShow] = useState(false);

    return (
        <div>
            <div className="login-screen__field" data-invalid={Boolean(error)}>
                <Lock
                    className="h-6 w-6 shrink-0"
                    strokeWidth={1.6}
                    aria-hidden="true"
                />
                <input
                    {...input}
                    type={show ? 'text' : 'password'}
                    aria-label={label}
                    onChange={(e) => onChange(e.target.value)}
                    aria-invalid={Boolean(error)}
                />
                <button
                    type="button"
                    onClick={() => setShow((v) => !v)}
                    aria-label={show ? 'Hide password' : 'Show password'}
                    aria-pressed={show}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#3b4170] hover:text-[#5a59eb]"
                >
                    {show ? (
                        <Eye className="h-6 w-6" strokeWidth={1.6} />
                    ) : (
                        <EyeOff className="h-6 w-6" strokeWidth={1.6} />
                    )}
                </button>
            </div>
            <FieldError>{error}</FieldError>
            {children}
        </div>
    );
}

/** A green or red message above the form. */
export function Notice({
    tone = 'good',
    children,
}: {
    tone?: 'good' | 'bad';
    children: ReactNode;
}) {
    return (
        <p
            role={tone === 'good' ? 'status' : 'alert'}
            className={
                tone === 'good'
                    ? 'mb-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-center text-sm font-medium text-emerald-800'
                    : 'mb-3 rounded-xl border border-red-200 bg-red-50 p-3 text-center text-sm font-medium text-red-800'
            }
        >
            {children}
        </p>
    );
}

/** The gradient main button of a card. */
export function SubmitButton({
    processing,
    disabled = false,
    label,
    busy,
}: {
    processing: boolean;
    disabled?: boolean;
    label: string;
    busy: string;
}) {
    return (
        <button
            type="submit"
            disabled={processing || disabled}
            className="login-screen__primary"
        >
            {processing ? (
                <>
                    <Loader2 className="h-5 w-5 animate-spin" />
                    {busy}
                </>
            ) : (
                <>
                    {label}
                    <ArrowRight className="h-5 w-5" />
                </>
            )}
        </button>
    );
}

/** The outlined button at the foot of a card: a link, or (with `onClick`) a plain button. */
export function OutlineButton({
    href,
    onClick,
    children,
}: {
    href?: string;
    onClick?: () => void;
    children: string;
}) {
    const text = (
        <span className="login-screen__gradient-text">{children}</span>
    );

    return href ? (
        <Link href={href} className="login-screen__secondary mt-4">
            {text}
        </Link>
    ) : (
        <button
            type="button"
            onClick={onClick}
            className="login-screen__secondary mt-4"
        >
            {text}
        </button>
    );
}
