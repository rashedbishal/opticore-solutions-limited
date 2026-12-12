import { Head, useForm } from '@inertiajs/react';
import { securityLayout } from '@/cms-glass/securityLayout';

export default function Reason({ action }: { action: string }) {
    const form = useForm({ reason: '' });

    return (
        <div className="flex min-h-screen items-center justify-center bg-background px-4 text-foreground">
            <Head title="Why?" />
            <form
                onSubmit={(e) => {
                    e.preventDefault();
                    form.post('/screen/reason');
                }}
                className="neo-panel w-full max-w-sm space-y-4 rounded-2xl p-8"
            >
                <h1 className="text-2xl font-black">Write down why</h1>
                <label htmlFor="reason" className="block text-sm">
                    {action} needs a written reason. It goes into the change
                    history.
                </label>
                <textarea
                    id="reason"
                    rows={3}
                    autoFocus
                    value={form.data.reason}
                    onChange={(e) => form.setData('reason', e.target.value)}
                    className="w-full rounded-xl border border-theme bg-theme-surface px-4 py-3 text-sm"
                />
                {form.errors.reason && (
                    <p className="text-xs text-red-500">{form.errors.reason}</p>
                )}
                <button
                    type="submit"
                    disabled={form.processing || !form.data.reason}
                    className="w-full rounded-xl bg-foreground py-3 text-xs font-black tracking-widest text-background uppercase disabled:opacity-50"
                >
                    Continue
                </button>
            </form>
        </div>
    );
}

Reason.layout = securityLayout;
