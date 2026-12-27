import type { FormEventHandler } from 'react';
import { Head, useForm } from '@inertiajs/react';

export default function StaffLogin() {
    const { data, setData, post, processing, errors } = useForm({
        email: '',
        password: '',
    });

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        post('/staff/login');
    };

    return (
        <div className="flex min-h-screen items-center justify-center bg-background px-4 pt-28 pb-10 text-foreground">
            <Head title="Staff sign in">
                <meta name="robots" content="noindex, nofollow" />
            </Head>
            <form
                onSubmit={submit}
                className="neo-panel w-full max-w-sm space-y-5 rounded-2xl p-8"
            >
                <div>
                    <p className="text-xs font-bold tracking-widest text-theme-muted uppercase">
                        Opticore Solutions
                    </p>
                    <h1 className="text-2xl font-black">Staff sign in</h1>
                </div>
                <div>
                    <label
                        htmlFor="email"
                        className="mb-1 block text-sm font-bold"
                    >
                        Company email
                    </label>
                    <input
                        id="email"
                        type="email"
                        autoComplete="username"
                        value={data.email}
                        onChange={(e) => setData('email', e.target.value)}
                        required
                        autoFocus
                        className="w-full rounded-xl border border-theme bg-theme-surface px-4 py-3 text-sm"
                    />
                    {errors.email && (
                        <p className="mt-1 text-xs text-red-500">
                            {errors.email}
                        </p>
                    )}
                </div>
                <div>
                    <label
                        htmlFor="password"
                        className="mb-1 block text-sm font-bold"
                    >
                        Password
                    </label>
                    <input
                        id="password"
                        type="password"
                        autoComplete="current-password"
                        value={data.password}
                        onChange={(e) => setData('password', e.target.value)}
                        required
                        className="w-full rounded-xl border border-theme bg-theme-surface px-4 py-3 text-sm"
                    />
                </div>
                <button
                    type="submit"
                    disabled={processing}
                    className="w-full rounded-xl bg-foreground py-3 text-xs font-black tracking-widest text-background uppercase disabled:opacity-50"
                >
                    {processing ? 'Signing in…' : 'Sign in'}
                </button>
                <a
                    href="/staff/forgot-password"
                    className="block py-2.5 text-center text-xs text-cyan-700 dark:text-cyan-400"
                >
                    Forgot your password?
                </a>
            </form>
        </div>
    );
}
