import { Head, useForm } from '@inertiajs/react';

const FIELD =
    'w-full rounded-xl border border-theme bg-theme-surface px-4 py-3 text-sm';

export default function ResetPassword({
    token,
    email,
}: {
    token: string;
    email: string;
}) {
    const form = useForm({
        token,
        email,
        password: '',
        password_confirmation: '',
    });
    const errors = form.errors as Record<string, string | undefined>;

    return (
        <div className="flex min-h-screen items-center justify-center bg-background px-4 pt-28 pb-10 text-foreground">
            <Head title="New password">
                <meta name="robots" content="noindex, nofollow" />
            </Head>
            <form
                onSubmit={(e) => {
                    e.preventDefault();
                    form.post('/staff/reset-password');
                }}
                className="neo-panel w-full max-w-sm space-y-3 rounded-2xl p-8"
            >
                <h1 className="text-2xl font-black">Choose a new password</h1>
                {(['password', 'password_confirmation'] as const).map(
                    (field) => (
                        <input
                            key={field}
                            type="password"
                            autoComplete="new-password"
                            aria-label={
                                field === 'password'
                                    ? 'New password'
                                    : 'New password again'
                            }
                            placeholder={
                                field === 'password'
                                    ? 'New password'
                                    : 'New password again'
                            }
                            value={form.data[field]}
                            onChange={(e) =>
                                form.setData(field, e.target.value)
                            }
                            className={FIELD}
                        />
                    ),
                )}
                {(errors.password || errors.email) && (
                    <p className="text-xs text-red-500">
                        {errors.password ?? errors.email}
                    </p>
                )}
                <button
                    type="submit"
                    disabled={form.processing}
                    className="w-full rounded-xl bg-foreground py-3 text-xs font-black tracking-widest text-background uppercase disabled:opacity-50"
                >
                    Save password
                </button>
            </form>
        </div>
    );
}
