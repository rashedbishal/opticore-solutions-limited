import type { ReactNode } from 'react';
import { useForm, usePage } from '@inertiajs/react';
import GlassSelect from '@/cms-glass/GlassSelect';
import AdminLayout from '@/components/Layout/AdminLayout';

interface Backup {
    name: string;
    megabytes: number;
}

const FIELD =
    'mt-1 block w-full rounded-lg border border-white/8 bg-[#060c1a] px-3 py-2 text-sm text-white';

export default function Restore({ backups }: { backups: Backup[] }) {
    const form = useForm<{
        name: string;
        confirm: string;
        upload: File | null;
    }>({ name: '', confirm: '', upload: null });
    const errors = usePage().props.errors as Record<string, string>;

    return (
        <form
            onSubmit={(e) => {
                e.preventDefault();
                form.post('/admin/configuration/restore', {
                    forceFormData: true,
                    preserveScroll: true,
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
            <label className="block">
                A backup on this server
                <GlassSelect
                    value={form.data.name}
                    onChange={(e) => form.setData('name', e.target.value)}
                    className={FIELD}
                >
                    <option value="">Choose…</option>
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
                    form.data.confirm !== 'RESTORE' ||
                    (!form.data.name && !form.data.upload)
                }
                className="rounded-lg border border-red-500/40 px-4 py-2 text-red-300 disabled:opacity-40"
            >
                {form.processing ? 'Restoring…' : 'Restore this backup'}
            </button>
        </form>
    );
}

Restore.layout = (page: ReactNode) => (
    <AdminLayout title="Restore a backup">{page}</AdminLayout>
);
