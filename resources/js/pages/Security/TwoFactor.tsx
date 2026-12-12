import { Head, router, useForm } from '@inertiajs/react';
import GlassSelect from '@/cms-glass/GlassSelect';
import { securityLayout } from '@/cms-glass/securityLayout';

interface Props {
    enrolled: boolean;
    secret: string | null;
    qr: string | null;
    recovery?: string[] | null;
    required: boolean;
    is_mother: boolean;
}

const FIELD =
    'w-full rounded-xl border border-theme bg-theme-surface px-4 py-3 text-sm';
const BUTTON =
    'rounded-xl bg-foreground px-5 py-2 text-xs font-black tracking-widest text-background uppercase disabled:opacity-50';

export default function TwoFactor({
    enrolled,
    secret,
    qr,
    recovery,
    required,
    is_mother,
}: Props) {
    const confirm = useForm({ code: '' });
    const off = useForm({ password: '' });
    const lock = useForm({ minutes: '0', pin: '', password: '' });
    const lockErrors = lock.errors as Record<string, string | undefined>;

    return (
        <div className="mx-auto max-w-md space-y-5 px-4 py-16 text-sm text-foreground">
            <Head title="Two-step sign-in" />
            <h1 className="text-3xl font-black">Two-step sign-in</h1>
            <p>
                After your password, you also enter a code from your phone. It
                keeps your account safe even if someone learns your password.
            </p>

            {recovery && (
                <div className="neo-panel rounded-2xl p-4">
                    <p className="font-bold">
                        Write these down now. They are shown only once, and each
                        works once if you lose your phone.
                    </p>
                    <ul className="mt-2 grid grid-cols-2 font-mono">
                        {recovery.map((code) => (
                            <li key={code}>{code}</li>
                        ))}
                    </ul>
                </div>
            )}

            {!enrolled && qr && (
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        confirm.post('/two-factor/setup');
                    }}
                    className="space-y-3"
                >
                    <p>
                        1. Scan this with Google Authenticator or a similar app.
                    </p>
                    <img src={qr} alt="QR code for your authenticator app" />
                    <p className="text-xs break-all text-theme-muted">
                        Or type this key: {secret}
                    </p>
                    <label htmlFor="code" className="block">
                        2. Enter the 6 digits it shows.
                    </label>
                    <input
                        id="code"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        value={confirm.data.code}
                        onChange={(e) =>
                            confirm.setData('code', e.target.value)
                        }
                        className={FIELD}
                    />
                    {confirm.errors.code && (
                        <p className="text-xs text-red-500">
                            {confirm.errors.code}
                        </p>
                    )}
                    <button
                        type="submit"
                        className={BUTTON}
                        disabled={confirm.processing || !confirm.data.code}
                    >
                        Turn it on
                    </button>
                </form>
            )}

            {enrolled && (
                <>
                    <p className="font-bold text-emerald-500">It is on.</p>
                    {!required && (
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                off.delete('/two-factor/setup');
                            }}
                            className="space-y-2"
                        >
                            <label htmlFor="password" className="block">
                                To turn it off, enter your password.
                            </label>
                            <input
                                id="password"
                                type="password"
                                value={off.data.password}
                                onChange={(e) =>
                                    off.setData('password', e.target.value)
                                }
                                className={FIELD}
                            />
                            {off.errors.password && (
                                <p className="text-xs text-red-500">
                                    {off.errors.password}
                                </p>
                            )}
                            <button
                                type="submit"
                                className="rounded-xl border border-theme px-5 py-2 text-xs font-bold"
                            >
                                Turn it off
                            </button>
                        </form>
                    )}
                    {is_mother && (
                        <label className="flex items-center gap-2">
                            <input
                                type="checkbox"
                                checked={required}
                                onChange={(e) =>
                                    router.put('/two-factor/required', {
                                        required: e.target.checked,
                                    })
                                }
                            />
                            Require it for all staff
                        </label>
                    )}
                </>
            )}

            <form
                onSubmit={(e) => {
                    e.preventDefault();
                    lock.put('/screen/settings', {
                        onSuccess: () => lock.reset('pin', 'password'),
                    });
                }}
                className="space-y-2 border-t border-theme pt-5"
            >
                <h2 className="text-lg font-bold">Screen lock</h2>
                <p>
                    Lock the screen when you leave it, and open it with a PIN.
                </p>
                <GlassSelect
                    aria-label="Lock after"
                    value={lock.data.minutes}
                    onChange={(e) => lock.setData('minutes', e.target.value)}
                    className={FIELD}
                >
                    <option value="0">Off</option>
                    {[1, 5, 15, 30, 60].map((m) => (
                        <option key={m} value={m}>
                            After {m} minute{m > 1 ? 's' : ''}
                        </option>
                    ))}
                </GlassSelect>
                {(['pin', 'password'] as const).map((field) => (
                    <input
                        key={field}
                        type="password"
                        aria-label={field === 'pin' ? 'PIN' : 'Your password'}
                        placeholder={
                            field === 'pin'
                                ? 'New PIN (4 to 8 digits)'
                                : 'Your password'
                        }
                        value={lock.data[field]}
                        onChange={(e) => lock.setData(field, e.target.value)}
                        className={FIELD}
                    />
                ))}
                {(lockErrors.pin || lockErrors.password) && (
                    <p className="text-xs text-red-500">
                        {lockErrors.pin ?? lockErrors.password}
                    </p>
                )}
                <button
                    type="submit"
                    className={BUTTON}
                    disabled={lock.processing || !lock.data.password}
                >
                    Save screen lock
                </button>
            </form>

            <a
                href="/screen/sessions"
                className="block font-bold text-cyan-500"
            >
                Signed-in devices →
            </a>

            <a href="/staff" className="block font-bold text-cyan-500">
                ← Back
            </a>
        </div>
    );
}

TwoFactor.layout = securityLayout;
