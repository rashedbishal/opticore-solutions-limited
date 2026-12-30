import type { ReactNode } from 'react';
import { router } from '@inertiajs/react';
import { useState } from 'react';
import AdminLayout from '@/components/Layout/AdminLayout';
import { askWhy } from '@/lib/ask';
import adminRoutes from '@/routes/admin';

const CARD = 'rounded-xl border border-red-500/20 bg-[#060c1a]/80 p-6';
const BUTTON =
    'rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-sm text-zinc-200 disabled:opacity-50';

interface Props {
    switches: {
        client_portal: boolean;
        client_chat: boolean;
        registration: boolean;
        orders: boolean;
    };
    employees: {
        id: number;
        name: string;
        suspended: boolean;
        reason: string | null;
    }[];
}

const SWITCHES = [
    {
        key: 'client_portal',
        label: 'Client portal',
        help: 'Clients cannot open orders, quotations, invoices or projects. Staff and payment callbacks keep working.',
    },
    {
        key: 'client_chat',
        label: 'Client messaging',
        help: 'Earlier messages stay readable. Nobody can send new ones.',
    },
    {
        key: 'registration',
        label: 'Client registration',
        help: 'Nobody can register a new account, by form or social sign-in. Existing clients sign in as usual.',
    },
    {
        key: 'orders',
        label: 'New orders',
        help: 'Clients cannot start or send in a new order. Saved drafts and existing orders keep working.',
    },
] as const;

const routes = adminRoutes.emergency;

export default function Emergency({ switches, employees }: Props) {
    const [picked, setPicked] = useState<number[]>([]);
    const [reason, setReason] = useState('');

    return (
        <div className="mx-auto max-w-3xl space-y-6">
            <h1 className="text-2xl font-bold text-white">
                Emergency controls
            </h1>

            {SWITCHES.map((s) => {
                const off = switches[s.key];

                return (
                    <div
                        key={s.key}
                        className={`${CARD} flex items-center gap-4`}
                    >
                        <div className="flex-1">
                            <p className="font-bold text-white">
                                {s.label}:{' '}
                                <span
                                    className={
                                        off
                                            ? 'text-red-400'
                                            : 'text-emerald-400'
                                    }
                                >
                                    {off ? 'OFF' : 'on'}
                                </span>
                            </p>
                            <p className="text-sm text-zinc-400">{s.help}</p>
                        </div>
                        <button
                            type="button"
                            className={BUTTON}
                            onClick={async () => {
                                const why = await askWhy(
                                    `${off ? 'Turn back on' : 'Switch off'} ${s.label.toLowerCase()}?`,
                                    {
                                        detail: 'Write why. It is kept in the settings history.',
                                        yes: off
                                            ? 'Turn back on'
                                            : 'Switch off',
                                        danger: !off,
                                    },
                                );

                                if (why && why.trim() !== '') {
                                    router.post(
                                        routes.toggle.url(),
                                        {
                                            switch: s.key,
                                            on: !off,
                                            reason: why.trim(),
                                        },
                                        { preserveScroll: true },
                                    );
                                }
                            }}
                        >
                            {off ? 'Turn back on' : 'Switch off'}
                        </button>
                    </div>
                );
            })}

            <div className={`${CARD} space-y-3`}>
                <h2 className="font-bold text-white">Suspend staff logins</h2>
                <ul className="space-y-1 text-sm text-zinc-300">
                    {employees.map((e) => (
                        <li key={e.id} className="flex items-center gap-3">
                            <label className="flex flex-1 items-center gap-2">
                                <input
                                    type="checkbox"
                                    disabled={e.suspended}
                                    checked={picked.includes(e.id)}
                                    onChange={(ev) =>
                                        setPicked(
                                            ev.target.checked
                                                ? [...picked, e.id]
                                                : picked.filter(
                                                      (id) => id !== e.id,
                                                  ),
                                        )
                                    }
                                />
                                {e.name}
                                {e.suspended && (
                                    <span className="text-xs text-red-400">
                                        blocked
                                        {e.reason && `: ${e.reason}`}
                                    </span>
                                )}
                            </label>
                            {e.suspended && e.reason && (
                                <button
                                    type="button"
                                    className={BUTTON}
                                    onClick={() =>
                                        router.post(
                                            routes.restore.url(e.id),
                                            {},
                                            { preserveScroll: true },
                                        )
                                    }
                                >
                                    Restore
                                </button>
                            )}
                        </li>
                    ))}
                </ul>
                <div className="flex flex-wrap gap-2">
                    <input
                        aria-label="Reason for suspending"
                        placeholder="Reason"
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        className="w-72 rounded-lg border border-white/8 bg-white/4 px-3 py-1.5 text-sm text-white"
                    />
                    <button
                        type="button"
                        className={BUTTON}
                        disabled={picked.length === 0 || !reason}
                        onClick={() =>
                            router.post(
                                routes.suspend.url(),
                                { employee_ids: picked, reason },
                                {
                                    preserveScroll: true,
                                    onSuccess: () => {
                                        setPicked([]);
                                        setReason('');
                                    },
                                },
                            )
                        }
                    >
                        Suspend {picked.length || ''} selected
                    </button>
                </div>
            </div>
        </div>
    );
}

Emergency.layout = (page: ReactNode) => (
    <AdminLayout title="Emergency controls" showErrors>
        {page}
    </AdminLayout>
);
