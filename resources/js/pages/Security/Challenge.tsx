import { Head, router, useForm } from '@inertiajs/react';

export default function Challenge() {
    const form = useForm({ code: '' });

    return (
        <div className="flex min-h-screen items-center justify-center bg-background px-4 pt-28 pb-10 text-foreground">
            <Head title="Enter your code">
                <meta name="robots" content="noindex, nofollow" />
            </Head>
            <form
                onSubmit={(e) => {
                    e.preventDefault();
                    form.post('/two-factor/challenge');
                }}
                className="neo-panel w-full max-w-sm space-y-4 rounded-2xl p-8"
            >
                <h1 className="text-2xl font-black">Enter your code</h1>
                <label htmlFor="code" className="block text-sm">
                    The 6 digits from your authenticator app, an emailed code,
                    or one of your recovery codes.
                </label>
                <input
                    id="code"
                    autoFocus
                    autoComplete="one-time-code"
                    value={form.data.code}
                    onChange={(e) => form.setData('code', e.target.value)}
                    className="w-full rounded-xl border border-theme bg-theme-surface px-4 py-3 text-lg tracking-widest"
                />
                {form.errors.code && (
                    <p className="text-xs text-red-500">{form.errors.code}</p>
                )}
                <button
                    type="submit"
                    disabled={form.processing || !form.data.code}
                    className="w-full rounded-xl bg-foreground py-3 text-xs font-black tracking-widest text-background uppercase disabled:opacity-50"
                >
                    Continue
                </button>
                <button
                    type="button"
                    className="w-full py-2.5 text-xs font-bold text-cyan-700 dark:text-cyan-400"
                    onClick={() => router.post('/two-factor/email')}
                >
                    Email me a code instead
                </button>
                <button
                    type="button"
                    className="w-full py-2.5 text-xs text-theme-muted"
                    onClick={() => router.post('/staff/logout')}
                >
                    Sign out
                </button>
            </form>
        </div>
    );
}
