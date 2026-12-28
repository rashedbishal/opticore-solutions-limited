import { Head, router, useForm } from '@inertiajs/react';
import { QUIET_SMALL } from '@/cms-glass/buttons';

export default function PasswordExpired({
    first = false,
}: {
    first?: boolean;
}) {
    const form = useForm({
        current_password: '',
        password: '',
        password_confirmation: '',
    });
    const errors = form.errors as Record<string, string | undefined>;

    return (
        <div className="flex min-h-screen items-center justify-center bg-background px-4 pt-28 pb-10 text-foreground">
            <Head title="Change your password" />
            <form
                onSubmit={(e) => {
                    e.preventDefault();
                    form.post('/staff/password-expired');
                }}
                className="neo-panel w-full max-w-sm space-y-3 rounded-2xl p-8"
            >
                <h1 className="text-2xl font-black">
                    {first
                        ? 'Choose your own password'
                        : 'Time to change your password'}
                </h1>
                <p className="text-sm">
                    {first
                        ? 'HR set your first password, so someone else knows it. Replace it with one only you know.'
                        : 'Passwords are changed every few months to keep accounts safe.'}
                </p>
                {(
                    [
                        ['current_password', 'Current password'],
                        ['password', 'New password'],
                        ['password_confirmation', 'New password again'],
                    ] as const
                ).map(([field, label]) => (
                    <input
                        key={field}
                        type="password"
                        aria-label={label}
                        placeholder={label}
                        value={form.data[field]}
                        onChange={(e) => form.setData(field, e.target.value)}
                        className="w-full rounded-xl border border-theme bg-theme-surface px-4 py-3 text-sm"
                    />
                ))}
                {(errors.current_password || errors.password) && (
                    <p className="text-xs text-red-500">
                        {errors.current_password ?? errors.password}
                    </p>
                )}
                <button
                    type="submit"
                    disabled={form.processing}
                    className="w-full rounded-xl bg-foreground py-3 text-xs font-black tracking-widest text-background uppercase disabled:opacity-50"
                >
                    Change password
                </button>
                <button
                    type="button"
                    onClick={() => router.post('/staff/logout')}
                    className={`${QUIET_SMALL} w-full`}
                >
                    Sign out
                </button>
            </form>
        </div>
    );
}
