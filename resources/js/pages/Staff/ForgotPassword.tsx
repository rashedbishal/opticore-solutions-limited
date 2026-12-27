import { Head, useForm, usePage } from '@inertiajs/react';

export default function ForgotPassword() {
    const form = useForm({ email: '' });
    const flash = usePage().props.flash as { success?: string } | undefined;

    return (
        <div className="flex min-h-screen items-center justify-center bg-background px-4 pt-28 pb-10 text-foreground">
            <Head title="Forgot password">
                <meta name="robots" content="noindex, nofollow" />
            </Head>
            <form
                onSubmit={(e) => {
                    e.preventDefault();
                    form.post('/staff/forgot-password');
                }}
                className="neo-panel w-full max-w-sm space-y-4 rounded-2xl p-8"
            >
                <h1 className="text-2xl font-black">Forgot your password?</h1>
                <label htmlFor="email" className="block text-sm">
                    Your company email
                </label>
                <input
                    id="email"
                    type="email"
                    required
                    value={form.data.email}
                    onChange={(e) => form.setData('email', e.target.value)}
                    className="w-full rounded-xl border border-theme bg-theme-surface px-4 py-3 text-sm"
                />
                {flash?.success && (
                    <p role="status" className="text-sm text-emerald-500">
                        {flash.success}
                    </p>
                )}
                <button
                    type="submit"
                    disabled={form.processing}
                    className="w-full rounded-xl bg-foreground py-3 text-xs font-black tracking-widest text-background uppercase disabled:opacity-50"
                >
                    Email me a link
                </button>
                <a
                    href="/staff/login"
                    className="block py-2.5 text-xs text-cyan-700 dark:text-cyan-400"
                >
                    ← Back to sign in
                </a>
            </form>
        </div>
    );
}
