import type { ReactNode } from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
import { ArrowRight, LogOut, Loader2 } from 'lucide-react';
import GuestLayout from '@/components/Layout/GuestLayout';

export default function VerifyEmail({ status }: { status?: string }) {
    const resendForm = useForm({});
    const codeForm = useForm({ code: '' });

    const resend = (e: React.FormEvent) => {
        e.preventDefault();
        resendForm.post('/email/verification-notification');
    };

    const verify = (e: React.FormEvent) => {
        e.preventDefault();
        codeForm.post('/email/verify-code');
    };

    return (
        <>
            <Head>
                <title>Verify Email</title>
                <meta name="robots" content="noindex, nofollow" />
            </Head>

            <div className="mb-[min(3vh,1.5rem)] text-center [@media(max-height:400px)]:mb-2">
                <h1 className="mb-[min(1vh,0.375rem)] text-[clamp(1.25rem,4vh,2.5rem)] font-black tracking-tighter text-foreground uppercase">
                    Verify Email
                </h1>
                <p className="text-sm font-medium text-theme-muted sm:text-base [@media(max-height:500px)]:hidden">
                    Enter the 6-digit code we emailed you to activate your
                    account. It expires in 10 minutes.
                </p>
            </div>

            {status === 'verification-code-sent' && (
                <div className="mb-[min(2vh,1rem)] rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-3 text-center text-xs font-bold text-emerald-700 sm:rounded-2xl sm:p-4 sm:text-sm dark:text-emerald-400 [@media(max-height:500px)]:p-2 [@media(max-height:500px)]:text-[11px]">
                    A new code has been sent to your email address.
                </div>
            )}

            <form onSubmit={verify} className="space-y-3 sm:space-y-4">
                <input
                    type="text"
                    name="code"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    pattern="\d{6}"
                    value={codeForm.data.code}
                    onChange={(e) =>
                        codeForm.setData(
                            'code',
                            e.target.value.replace(/\D/g, ''),
                        )
                    }
                    placeholder="000000"
                    aria-label="6-digit verification code"
                    className="w-full rounded-xl border border-theme bg-theme-surface py-3 text-center text-2xl font-black tracking-[0.5em] text-foreground transition-all placeholder:text-theme-subtle focus:border-cyan-500/50 focus:outline-none"
                    required
                />
                {codeForm.errors.code && (
                    <p className="text-center text-xs text-red-500">
                        {codeForm.errors.code}
                    </p>
                )}
                <button
                    type="submit"
                    disabled={
                        codeForm.processing || codeForm.data.code.length !== 6
                    }
                    className="group flex w-full items-center justify-center gap-2 rounded-xl bg-foreground py-3 text-xs font-black tracking-widest text-background uppercase shadow-lg transition-all hover:bg-cyan-400 hover:text-white disabled:opacity-50 sm:rounded-2xl sm:py-4 sm:text-sm sm:shadow-2xl [@media(max-height:500px)]:py-2"
                >
                    {codeForm.processing ? (
                        <>
                            <Loader2 className="h-4 w-4 animate-spin sm:h-5 sm:w-5" />
                            Checking...
                        </>
                    ) : (
                        <>
                            Verify
                            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1 sm:h-5 sm:w-5" />
                        </>
                    )}
                </button>
            </form>

            <form onSubmit={resend} className="mt-3 text-center">
                <button
                    type="submit"
                    disabled={resendForm.processing}
                    className="-my-1.5 px-3 py-2.5 text-[11px] font-bold tracking-widest text-theme-muted uppercase transition-colors hover:text-foreground disabled:opacity-50 sm:text-xs"
                >
                    {resendForm.processing ? 'Sending...' : 'Send a new code'}
                </button>
            </form>

            <div className="mt-[min(3vh,3rem)] text-center [@media(max-height:500px)]:mt-3">
                <Link
                    href="/logout"
                    method="post"
                    as="button"
                    className="mx-auto -my-1.5 flex items-center justify-center gap-2 px-3 py-2.5 text-[11px] font-bold tracking-widest text-theme-muted uppercase transition-colors hover:text-foreground sm:text-xs"
                >
                    <LogOut className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                    Sign Out
                </Link>
            </div>
        </>
    );
}

VerifyEmail.layout = (page: ReactNode) => (
    <GuestLayout children={page} maxWidth="lg" />
);
