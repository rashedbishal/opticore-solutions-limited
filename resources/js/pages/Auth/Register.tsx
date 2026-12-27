import type { ReactNode } from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
import { Mail, Lock, User, Phone, ArrowRight, Loader2 } from 'lucide-react';
import { useState } from 'react';
import GuestLayout from '@/components/Layout/GuestLayout';
import useHydrated from '@/hooks/useHydrated';

export default function Register({
    industries = [],
}: {
    industries?: string[];
}) {
    const [countryCode, setCountryCode] = useState('+880');
    const [localPhone, setLocalPhone] = useState('');

    const COUNTRY_CODES = [
        { code: '+880', label: 'BD (+880)' },
        { code: '+1', label: 'US/CA (+1)' },
        { code: '+44', label: 'UK (+44)' },
        { code: '+61', label: 'AU (+61)' },
        { code: '+91', label: 'IN (+91)' },
        { code: '+971', label: 'UAE (+971)' },
        { code: '+65', label: 'SG (+65)' },
        { code: '+49', label: 'DE (+49)' },
    ];
    const ready = useHydrated();
    const { data, setData, post, processing, errors } = useForm({
        name: '',
        email: '',
        phone_number: '',
        username: '',
        account_type: 'individual' as 'individual' | 'company',
        company_name: '',
        industry: '',
        established_year: '',
        company_address: '',
        company_description: '',
        trade_licence: null as File | null,
        password: '',
        password_confirmation: '',
    });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post('/register');
    };

    return (
        <>
            <Head>
                <title>Create Account</title>
                <meta name="robots" content="noindex, nofollow" />
            </Head>

            <div className="mb-[min(2vh,1rem)] text-center [@media(max-height:400px)]:mb-1.5">
                <h1 className="mb-[min(1vh,0.375rem)] text-[clamp(1.1rem,3.5vh,2rem)] font-black tracking-tighter text-foreground uppercase">
                    Start Your Journey
                </h1>
                <p className="text-[10px] font-medium text-theme-muted sm:text-sm [@media(max-height:400px)]:hidden">
                    Join 50+ brands and creators at Opticore.
                </p>
            </div>

            {(errors as Record<string, string | undefined>).social && (
                <div className="mb-[min(2vh,0.75rem)] rounded-xl border border-red-500/20 bg-red-500/10 p-2 text-center text-[10px] font-bold text-red-400 sm:p-4 sm:text-sm">
                    {(errors as Record<string, string | undefined>).social}
                </div>
            )}

            <form
                method="post"
                onSubmit={submit}
                className="space-y-2.5 sm:space-y-3 [@media(max-height:500px)]:space-y-1.5"
            >
                <div className="grid grid-cols-2 gap-2.5 sm:gap-3 [@media(max-height:400px)]:hidden">
                    <a
                        href="/auth/google/redirect"
                        className="flex items-center justify-center gap-2 rounded-xl border border-theme bg-theme-surface py-2.5 transition-colors hover:bg-theme-surface-hover sm:gap-3 sm:py-3 [@media(max-height:500px)]:py-2"
                    >
                        <img
                            src="/images/icons/google.svg"
                            className="h-4 w-4 sm:h-5 sm:w-5"
                            alt="Google"
                            decoding="async"
                        />
                        <span className="text-xs font-bold text-foreground sm:text-sm [@media(max-height:500px)]:hidden">
                            Google
                        </span>
                    </a>
                    <a
                        href="/auth/facebook/redirect"
                        className="flex items-center justify-center gap-2 rounded-xl border border-theme bg-theme-surface py-2.5 transition-colors hover:bg-theme-surface-hover sm:gap-3 sm:py-3 [@media(max-height:500px)]:py-2"
                    >
                        <svg
                            className="h-4 w-4 text-blue-500 sm:h-5 sm:w-5"
                            fill="currentColor"
                            viewBox="0 0 24 24"
                        >
                            <path d="M22 12c0-5.52-4.48-10-10-10S2 6.48 2 12c0 4.84 3.44 8.87 8 9.8V15H8v-3h2V9.5C10 7.57 11.57 6 13.5 6H16v3h-2c-.55 0-1 .45-1 1v2h3l-.5 3H13v6.8c4.56-.93 8-4.96 8-9.8z" />
                        </svg>
                        <span className="text-xs font-bold text-foreground sm:text-sm [@media(max-height:500px)]:hidden">
                            Facebook
                        </span>
                    </a>
                </div>

                <div className="flex items-center gap-3 py-0.5 sm:gap-4 sm:py-1 [@media(max-height:400px)]:hidden">
                    <div className="flex-1 border-t border-theme"></div>
                    <span className="text-[10px] font-bold tracking-widest text-theme-subtle uppercase">
                        Or sign up with email
                    </span>
                    <div className="flex-1 border-t border-theme"></div>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3 [@media(max-height:500px)]:grid-cols-2 [@media(max-height:500px)]:gap-1.5">
                    <div className="group">
                        <div className="relative">
                            <div className="absolute top-1/2 left-4 -translate-y-1/2 text-theme-muted transition-colors group-focus-within:text-cyan-400">
                                <User className="h-4 w-4" />
                            </div>
                            <input
                                aria-label="Full name"
                                type="text"
                                name="name"
                                value={data.name}
                                onChange={(e) =>
                                    setData('name', e.target.value)
                                }
                                placeholder="Full Name"
                                className="w-full rounded-xl border border-theme bg-theme-surface py-2.5 pr-4 pl-11 text-xs text-foreground transition-all placeholder:text-theme-subtle focus:border-cyan-500/50 focus:outline-none sm:py-3 sm:text-sm [@media(max-height:500px)]:py-1.5"
                                required
                            />
                        </div>
                        {errors.name && (
                            <p className="mt-1 ml-3 text-xs text-red-600 dark:text-red-400">
                                {errors.name}
                            </p>
                        )}
                    </div>

                    <div className="group">
                        <div className="relative">
                            <div className="absolute top-1/2 left-4 -translate-y-1/2 text-theme-muted transition-colors group-focus-within:text-cyan-400">
                                <Mail className="h-4 w-4" />
                            </div>
                            <input
                                aria-label="Email address"
                                type="email"
                                name="email"
                                value={data.email}
                                onChange={(e) =>
                                    setData('email', e.target.value)
                                }
                                placeholder="Email Address"
                                className="w-full rounded-xl border border-theme bg-theme-surface py-2.5 pr-4 pl-11 text-xs text-foreground transition-all placeholder:text-theme-subtle focus:border-cyan-500/50 focus:outline-none sm:py-3 sm:text-sm [@media(max-height:500px)]:py-1.5"
                                required
                            />
                        </div>
                        {errors.email && (
                            <p className="mt-1 ml-3 text-xs text-red-600 dark:text-red-400">
                                {errors.email}
                            </p>
                        )}
                    </div>

                    <div className="group sm:col-span-2 [@media(max-height:500px)]:col-span-2">
                        <div className="relative">
                            <div className="absolute top-1/2 left-4 z-10 -translate-y-1/2 text-theme-muted transition-colors group-focus-within:text-cyan-400">
                                <Phone className="h-4 w-4" />
                            </div>
                            <div className="flex w-full overflow-hidden rounded-xl border border-theme bg-theme-surface transition-all focus-within:border-cyan-500/50">
                                <select
                                    aria-label="Country code"
                                    value={countryCode}
                                    onChange={(e) => {
                                        setCountryCode(e.target.value);

                                        if (localPhone) {
                                            setData(
                                                'phone_number',
                                                `${e.target.value}${localPhone}`,
                                            );
                                        }
                                    }}
                                    className="cursor-pointer border-y-0 border-r border-l-0 border-theme bg-transparent py-2.5 pr-8 pl-11 text-xs font-medium text-foreground outline-none focus:border-theme focus:ring-0 sm:py-3 sm:text-sm [@media(max-height:500px)]:py-1.5"
                                >
                                    {COUNTRY_CODES.map((country) => (
                                        <option
                                            key={country.code}
                                            value={country.code}
                                        >
                                            {country.label}
                                        </option>
                                    ))}
                                </select>
                                <input
                                    aria-label="Phone number"
                                    type="tel"
                                    value={localPhone}
                                    onChange={(e) => {
                                        // Only allow digits
                                        const val = e.target.value.replace(
                                            /\D/g,
                                            '',
                                        );
                                        setLocalPhone(val);

                                        if (val) {
                                            setData(
                                                'phone_number',
                                                `${countryCode}${val}`,
                                            );
                                        } else {
                                            setData('phone_number', '');
                                        }
                                    }}
                                    pattern="[0-9]*"
                                    inputMode="numeric"
                                    placeholder="Phone Number"
                                    className="w-full border-none bg-transparent px-4 py-2.5 text-xs text-foreground outline-none placeholder:text-theme-subtle focus:ring-0 sm:py-3 sm:text-sm [@media(max-height:500px)]:py-1.5"
                                />
                            </div>
                        </div>
                        {errors.phone_number && (
                            <p className="mt-1 ml-3 text-xs text-red-600 dark:text-red-400">
                                {errors.phone_number}
                            </p>
                        )}
                    </div>

                    <div className="group sm:col-span-2 [@media(max-height:500px)]:col-span-2">
                        <input
                            aria-label="Username (optional)"
                            type="text"
                            name="username"
                            value={data.username}
                            onChange={(e) =>
                                setData(
                                    'username',
                                    e.target.value.toLowerCase(),
                                )
                            }
                            placeholder="Username (optional, for signing in)"
                            autoCapitalize="none"
                            className="w-full rounded-xl border border-theme bg-theme-surface px-4 py-2.5 text-xs text-foreground transition-all placeholder:text-theme-subtle focus:border-cyan-500/50 focus:outline-none sm:py-3 sm:text-sm [@media(max-height:500px)]:py-1.5"
                        />
                        {errors.username && (
                            <p className="mt-1 ml-3 text-xs text-red-600 dark:text-red-400">
                                {errors.username}
                            </p>
                        )}
                    </div>

                    <div className="sm:col-span-2 [@media(max-height:500px)]:col-span-2">
                        <div
                            role="radiogroup"
                            aria-label="Account type"
                            className="grid grid-cols-2 gap-2"
                        >
                            {(
                                [
                                    ['individual', 'Individual'],
                                    ['company', 'Business'],
                                ] as const
                            ).map(([value, label]) => (
                                <button
                                    key={value}
                                    type="button"
                                    role="radio"
                                    aria-checked={data.account_type === value}
                                    onClick={() =>
                                        setData('account_type', value)
                                    }
                                    className={`rounded-xl border py-2 text-xs font-bold transition-colors sm:text-sm ${
                                        data.account_type === value
                                            ? 'border-cyan-500/60 bg-cyan-500/10 text-foreground'
                                            : 'border-theme bg-theme-surface text-theme-muted hover:bg-theme-surface-hover'
                                    }`}
                                >
                                    {label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {data.account_type === 'company' && (
                        <>
                            {(
                                [
                                    ['company_name', 'Company name', true],
                                    ['industry', 'Industry', false],
                                    ['company_address', 'Address', false],
                                ] as const
                            ).map(([field, label, required]) => (
                                <div
                                    key={field}
                                    className="group sm:col-span-2 [@media(max-height:500px)]:col-span-2"
                                >
                                    <input
                                        aria-label={label}
                                        type="text"
                                        name={field}
                                        value={data[field]}
                                        onChange={(e) =>
                                            setData(field, e.target.value)
                                        }
                                        placeholder={label}
                                        required={required}
                                        list={
                                            field === 'industry'
                                                ? 'industry-list'
                                                : undefined
                                        }
                                        className="w-full rounded-xl border border-theme bg-theme-surface px-4 py-2.5 text-xs text-foreground transition-all placeholder:text-theme-subtle focus:border-cyan-500/50 focus:outline-none sm:py-3 sm:text-sm [@media(max-height:500px)]:py-1.5"
                                    />
                                    {errors[field] && (
                                        <p className="mt-1 ml-3 text-xs text-red-600 dark:text-red-400">
                                            {errors[field]}
                                        </p>
                                    )}
                                </div>
                            ))}
                            <div className="group sm:col-span-2 [@media(max-height:500px)]:col-span-2">
                                <label
                                    htmlFor="trade_licence"
                                    className="mb-1 ml-3 block text-[10px] text-theme-muted"
                                >
                                    Trade licence (optional, PDF or image)
                                </label>
                                <input
                                    id="trade_licence"
                                    type="file"
                                    name="trade_licence"
                                    accept=".pdf,.jpg,.jpeg,.png"
                                    onChange={(e) =>
                                        setData(
                                            'trade_licence',
                                            e.target.files?.[0] ?? null,
                                        )
                                    }
                                    className="w-full text-xs text-foreground"
                                />
                                {errors.trade_licence && (
                                    <p className="mt-1 ml-3 text-xs text-red-600 dark:text-red-400">
                                        {errors.trade_licence}
                                    </p>
                                )}
                            </div>
                            <datalist id="industry-list">
                                {industries.map((name) => (
                                    <option key={name} value={name} />
                                ))}
                            </datalist>
                            <div className="group sm:col-span-2 [@media(max-height:500px)]:col-span-2">
                                <input
                                    aria-label="Year established"
                                    type="number"
                                    name="established_year"
                                    value={data.established_year}
                                    onChange={(e) =>
                                        setData(
                                            'established_year',
                                            e.target.value,
                                        )
                                    }
                                    placeholder="Year established"
                                    min={1800}
                                    max={new Date().getFullYear()}
                                    className="w-full rounded-xl border border-theme bg-theme-surface px-4 py-2.5 text-xs text-foreground transition-all placeholder:text-theme-subtle focus:border-cyan-500/50 focus:outline-none sm:py-3 sm:text-sm [@media(max-height:500px)]:py-1.5"
                                />
                                {errors.established_year && (
                                    <p className="mt-1 ml-3 text-xs text-red-600 dark:text-red-400">
                                        {errors.established_year}
                                    </p>
                                )}
                            </div>
                        </>
                    )}

                    <div className="group">
                        <div className="relative">
                            <div className="absolute top-1/2 left-4 -translate-y-1/2 text-theme-muted transition-colors group-focus-within:text-violet-400">
                                <Lock className="h-4 w-4" />
                            </div>
                            <input
                                aria-label="Create password"
                                type="password"
                                name="password"
                                value={data.password}
                                onChange={(e) =>
                                    setData('password', e.target.value)
                                }
                                placeholder="Create Password"
                                className="w-full rounded-xl border border-theme bg-theme-surface py-2.5 pr-4 pl-11 text-xs text-foreground transition-all placeholder:text-theme-subtle focus:border-violet-500/50 focus:outline-none sm:py-3 sm:text-sm [@media(max-height:500px)]:py-1.5"
                                required
                            />
                        </div>
                        {errors.password && (
                            <p className="mt-1 ml-3 text-xs text-red-600 dark:text-red-400">
                                {errors.password}
                            </p>
                        )}
                    </div>

                    <div className="group">
                        <div className="relative">
                            <div className="absolute top-1/2 left-4 -translate-y-1/2 text-theme-muted transition-colors group-focus-within:text-violet-400">
                                <Lock className="h-4 w-4" />
                            </div>
                            <input
                                aria-label="Confirm password"
                                type="password"
                                name="password_confirmation"
                                value={data.password_confirmation}
                                onChange={(e) =>
                                    setData(
                                        'password_confirmation',
                                        e.target.value,
                                    )
                                }
                                placeholder="Confirm Password"
                                className="w-full rounded-xl border border-theme bg-theme-surface py-2.5 pr-4 pl-11 text-xs text-foreground transition-all placeholder:text-theme-subtle focus:border-violet-500/50 focus:outline-none sm:py-3 sm:text-sm [@media(max-height:500px)]:py-1.5"
                                required
                            />
                        </div>
                    </div>
                </div>

                <div className="flex items-center px-1">
                    <label className="group flex cursor-pointer items-start gap-2 sm:gap-3">
                        <input
                            type="checkbox"
                            className="mt-0.5 h-3.5 w-3.5 rounded border-theme bg-theme-surface text-cyan-500 focus:ring-offset-background sm:h-4 sm:w-4"
                            required
                        />
                        <span className="text-[10px] leading-tight text-theme-muted sm:text-xs sm:leading-relaxed">
                            I agree to the{' '}
                            <Link
                                href="/old-web/terms-conditions"
                                className="text-foreground hover:text-cyan-400"
                            >
                                Terms
                            </Link>{' '}
                            and{' '}
                            <Link
                                href="/old-web/privacy-policy"
                                className="text-foreground hover:text-cyan-400"
                            >
                                Privacy
                            </Link>
                            .
                        </span>
                    </label>
                </div>

                <button
                    type="submit"
                    disabled={processing || !ready}
                    className="group flex w-full items-center justify-center gap-2 rounded-xl bg-foreground py-3 text-xs font-black tracking-widest text-background uppercase shadow-lg transition-all hover:bg-cyan-400 hover:text-white sm:py-3.5 sm:text-sm [@media(max-height:500px)]:py-2"
                >
                    {processing ? (
                        <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            Creating...
                        </>
                    ) : (
                        <>
                            Create Account
                            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                        </>
                    )}
                </button>
            </form>

            <div className="mt-[min(2vh,2rem)] text-center [@media(max-height:500px)]:mt-1.5">
                <p className="text-xs text-theme-muted sm:text-sm">
                    Already have an account?{' '}
                    <Link
                        href="/login"
                        className="font-bold text-foreground transition-colors hover:text-cyan-400"
                    >
                        Sign in
                    </Link>
                </p>
            </div>
        </>
    );
}

Register.layout = (page: ReactNode) => (
    <GuestLayout children={page} maxWidth="xl" />
);
