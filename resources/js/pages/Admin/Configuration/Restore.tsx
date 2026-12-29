import type { ReactNode } from 'react';
import { router, useForm, usePage } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import GlassSelect from '@/cms-glass/GlassSelect';
import AdminLayout from '@/components/Layout/AdminLayout';

interface Backup {
    name: string;
    megabytes: number;
}

interface RestoreStatus {
    state: 'idle' | 'queued' | 'running' | 'done' | 'failed';
    message: string | null;
    backup: string | null;
    by: string | null;
    queued_at: string | null;
    started_at: string | null;
    finished_at: string | null;
}

const FIELD =
    'mt-1 block w-full rounded-lg border border-white/8 bg-[#060c1a] px-3 py-2 text-sm text-white';

const URL = '/admin/configuration/restore';

export default function Restore({
    backups,
    status: saved,
}: {
    backups: Backup[];
    status: RestoreStatus;
}) {
    const form = useForm<{
        name: string;
        confirm: string;
        upload: File | null;
    }>({ name: '', confirm: '', upload: null });
    const errors = usePage().props.errors as Record<string, string>;
    // What the background check last heard; the saved status is shown until it hears something newer.
    const [heard, setHeard] = useState<RestoreStatus | null>(null);
    const [reconnecting, setReconnecting] = useState(false);
    const [signedOut, setSignedOut] = useState(false);
    const status = heard ?? saved;
    const active = status.state === 'queued' || status.state === 'running';

    useEffect(() => {
        if (!active) {
            return;
        }

        let stopped = false;
        let timer: ReturnType<typeof setTimeout>;

        const check = async () => {
            try {
                // A plain request, not an Inertia visit: while the site is closed it answers 503, and an
                // Inertia visit would replace this page with the error page.
                const response = await fetch(URL, {
                    headers: {
                        Accept: 'application/json',
                        'X-Requested-With': 'XMLHttpRequest',
                    },
                    credentials: 'same-origin',
                    redirect: 'manual',
                });

                if (stopped) {
                    return;
                }

                if (
                    response.type === 'opaqueredirect' ||
                    response.status === 401 ||
                    response.status === 419
                ) {
                    // The data was replaced and this sign-in is not in it: the result is waiting after signing in again.
                    setSignedOut(true);
                    setReconnecting(false);

                    return;
                }

                if (!response.ok) {
                    // 503 while the site is closed, or the server is busy: try again.
                    setReconnecting(true);
                    timer = setTimeout(check, 3000);

                    return;
                }

                const next = (await response.json()) as RestoreStatus;

                setReconnecting(false);
                setHeard(next);

                if (next.state === 'queued' || next.state === 'running') {
                    timer = setTimeout(check, 3000);
                } else {
                    router.reload({ only: ['backups', 'status'] });
                }
            } catch {
                // no answer at all (the server is restarting): try again
                if (!stopped) {
                    setReconnecting(true);
                    timer = setTimeout(check, 3000);
                }
            }
        };

        timer = setTimeout(check, 3000);

        return () => {
            stopped = true;
            clearTimeout(timer);
        };
    }, [active]);

    return (
        <form
            onSubmit={(e) => {
                e.preventDefault();
                form.post(URL, {
                    forceFormData: true,
                    preserveScroll: true,
                    onSuccess: () => {
                        setHeard(null);
                        setSignedOut(false);
                        form.reset('confirm', 'upload');
                    },
                });
            }}
            className="mx-auto max-w-xl space-y-4 text-sm text-zinc-300"
        >
            <h1 className="text-2xl font-bold text-white">Restore a backup</h1>

            <p className="rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-red-300">
                A databases backup replaces everything entered since it was
                made. The site is closed while it runs. A files backup puts its
                files back and keeps newer ones.
            </p>

            {status.state !== 'idle' && (
                <div
                    role="status"
                    aria-live="polite"
                    className="rounded-lg border border-white/10 bg-white/5 p-4"
                >
                    <p className="font-semibold text-white">
                        {status.state === 'queued' &&
                            'Waiting for the server to start the restore…'}
                        {status.state === 'running' &&
                            'Restoring. This can take several minutes.'}
                        {status.state === 'done' && 'The restore is done.'}
                        {status.state === 'failed' &&
                            'The restore did not finish.'}
                    </p>
                    {status.backup && (
                        <p className="mt-1 text-xs text-zinc-400">
                            {status.backup}
                            {status.by ? `, started by ${status.by}` : ''}
                        </p>
                    )}
                    {status.message && (
                        <p
                            className={
                                status.state === 'failed'
                                    ? 'mt-2 text-red-300'
                                    : 'mt-2 text-emerald-300'
                            }
                        >
                            {status.message}
                        </p>
                    )}
                    {active && reconnecting && (
                        <p className="mt-2 text-amber-200">
                            The site is closed for a moment while the data is
                            replaced; this page reconnects by itself.
                        </p>
                    )}
                    {active && signedOut && (
                        <p className="mt-2 text-amber-200">
                            You were signed out while the data was replaced.{' '}
                            <a href="/admin/login" className="underline">
                                Sign in again
                            </a>{' '}
                            to see how it ended.
                        </p>
                    )}
                </div>
            )}

            <p>
                Backups come from two places: the zip you download under
                Configuration (upload it below), and the safety copy this screen
                saves just before every restore, so a restore can be undone.
                With the off-site backup set up, that copy goes to Google Drive
                and is not kept on the server; download it from there and
                upload it below to undo a restore.
            </p>
            <label className="block">
                A backup saved on this server
                <GlassSelect
                    value={form.data.name}
                    onChange={(e) => form.setData('name', e.target.value)}
                    className={FIELD}
                >
                    <option value="">
                        {backups.length === 0 ? 'None saved yet' : 'Choose…'}
                    </option>
                    {backups.map((b) => (
                        <option key={b.name} value={b.name}>
                            {b.name} ({b.megabytes} MB)
                        </option>
                    ))}
                </GlassSelect>
            </label>
            <label className="block">
                Or upload one made by this site
                <input
                    type="file"
                    accept=".zip"
                    onChange={(e) =>
                        form.setData('upload', e.target.files?.[0] ?? null)
                    }
                    className={FIELD}
                />
            </label>
            <label className="block">
                Type RESTORE to confirm
                <input
                    value={form.data.confirm}
                    onChange={(e) => form.setData('confirm', e.target.value)}
                    className={FIELD}
                />
            </label>
            {Object.values(errors).map((message) => (
                <p key={message} className="text-red-400">
                    {message}
                </p>
            ))}
            <button
                type="submit"
                disabled={
                    form.processing ||
                    active ||
                    form.data.confirm !== 'RESTORE' ||
                    (!form.data.name && !form.data.upload)
                }
                className="rounded-lg border border-red-500/40 px-4 py-2 text-red-300 disabled:opacity-40"
            >
                {form.processing
                    ? 'Starting…'
                    : active
                      ? 'A restore is running'
                      : 'Restore this backup'}
            </button>
            <p className="text-xs text-zinc-400">
                For a very large backup, the same restore can be run on the
                server with the existing command{' '}
                <code className="text-zinc-200">
                    php artisan backup:restore
                </code>
                .
            </p>
        </form>
    );
}

Restore.layout = (page: ReactNode) => (
    <AdminLayout title="Restore a backup">{page}</AdminLayout>
);
