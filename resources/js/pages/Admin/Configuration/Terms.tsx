import type { ReactNode } from 'react';
import { useForm } from '@inertiajs/react';
import AdminLayout from '@/components/Layout/AdminLayout';

interface Version {
    version: number;
    body: string;
    by: string;
    on: string;
}

export default function Terms({
    versions,
    can_publish,
}: {
    versions: Version[];
    can_publish: boolean;
}) {
    const form = useForm({ body: versions[0]?.body ?? '' });

    return (
        <div className="mx-auto max-w-3xl space-y-5 text-sm text-zinc-300">
            <h1 className="text-2xl font-bold text-white">General terms</h1>

            <p className="text-zinc-400">
                These general terms go on every quotation when it is sent. A
                quotation keeps the version it was sent with. Terms written on a
                single quotation are added after them.
            </p>
            {can_publish ? (
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        form.post('/admin/configuration/terms', {
                            preserveScroll: true,
                        });
                    }}
                    className="space-y-2"
                >
                    <textarea
                        aria-label="General terms"
                        rows={10}
                        value={form.data.body}
                        onChange={(e) => form.setData('body', e.target.value)}
                        className="w-full rounded-lg border border-white/8 bg-[#060c1a] px-3 py-2 text-white"
                    />
                    {form.errors.body && (
                        <p className="text-red-400">{form.errors.body}</p>
                    )}
                    <button
                        type="submit"
                        disabled={
                            form.processing ||
                            !form.data.body ||
                            form.data.body === versions[0]?.body
                        }
                        className="rounded-lg border border-white/10 px-3 py-2 disabled:opacity-40"
                    >
                        Publish as version {(versions[0]?.version ?? 0) + 1}
                    </button>
                </form>
            ) : (
                <p>Only a Super Admin can publish new terms.</p>
            )}
            <ul className="space-y-2">
                {versions.map((v) => (
                    <li
                        key={v.version}
                        className="rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-4"
                    >
                        <p className="font-bold text-white">
                            Version {v.version} · {v.on} · {v.by}
                        </p>
                        <p className="mt-1 whitespace-pre-line text-zinc-400">
                            {v.body}
                        </p>
                    </li>
                ))}
            </ul>
        </div>
    );
}

Terms.layout = (page: ReactNode) => (
    <AdminLayout title="General terms">{page}</AdminLayout>
);
