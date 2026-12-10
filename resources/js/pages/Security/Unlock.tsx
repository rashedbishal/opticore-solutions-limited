import { Head, router, useForm } from '@inertiajs/react';

export default function Unlock({ mode }: { mode: 'password' | 'pin' }) {
    const form = useForm({ secret: '' });
    const pin = mode === 'pin';

    return (
        <div className="flex min-h-screen items-center justify-center bg-background px-4 text-foreground">
            <Head title={pin ? 'Locked' : 'Confirm it is you'} />
            <form
                onSubmit={(e) => {
                    e.preventDefault();
                    form.post(
                        pin ? '/screen/unlock' : '/screen/confirm-password',
                    );
                }}
                className="neo-panel w-full max-w-sm space-y-4 rounded-2xl p-8"
            >
                <h1 className="text-2xl font-black">
                    {pin ? 'Screen locked' : 'Confirm it is you'}
                </h1>
                <label htmlFor="secret" className="block text-sm">
                    {pin
                        ? 'Enter your PIN to carry on.'
                        : 'This is a sensitive action. Enter your password.'}
                </label>
                <input
                    id="secret"
                    type="password"
                    inputMode={pin ? 'numeric' : undefined}
                    autoComplete={pin ? 'off' : 'current-password'}
                    autoFocus
                    value={form.data.secret}
                    onChange={(e) => form.setData('secret', e.target.value)}
                    className="w-full rounded-xl border border-theme bg-theme-surface px-4 py-3 text-lg"
                />
                {form.errors.secret && (
                    <p className="text-xs text-red-500">{form.errors.secret}</p>
                )}
                <button
                    type="submit"
                    disabled={form.processing || !form.data.secret}
                    className="w-full rounded-xl bg-foreground py-3 text-xs font-black tracking-widest text-background uppercase disabled:opacity-50"
                >
                    Continue
                </button>
                <button
                    type="button"
                    onClick={() => router.post('/staff/logout')}
                    className="w-full text-xs text-theme-muted"
                >
                    Sign out
                </button>
            </form>
        </div>
    );
}
