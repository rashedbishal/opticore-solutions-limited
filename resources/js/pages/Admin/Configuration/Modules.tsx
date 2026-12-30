import type { ReactNode } from 'react';
import { router } from '@inertiajs/react';
import AdminLayout from '@/components/Layout/AdminLayout';

interface Module {
    key: string;
    label: string;
    section: string;
    locked: boolean;
    on: boolean;
}

export default function Modules({ modules }: { modules: Module[] }) {
    return (
        <div className="mx-auto max-w-3xl space-y-4 text-sm text-zinc-300">
            <h1 className="text-2xl font-bold text-white">Module switches</h1>

            <p className="text-zinc-400">
                Switch a module off while it is unfinished. It disappears from
                the menu and its pages are refused for everyone. Nothing is
                deleted, and switching it back on restores it.
            </p>
            <ul className="space-y-1">
                {modules.map((m) => (
                    <li key={m.key}>
                        <label className="flex items-center gap-3">
                            <input
                                type="checkbox"
                                disabled={m.locked}
                                checked={m.on}
                                onChange={(e) =>
                                    router.put(
                                        `/admin/configuration/modules/${m.key}`,
                                        { enabled: e.target.checked },
                                        { preserveScroll: true },
                                    )
                                }
                            />
                            {m.label}
                            <span className="text-xs text-zinc-500">
                                {m.section}
                                {m.locked && ' · always on'}
                            </span>
                        </label>
                    </li>
                ))}
            </ul>
        </div>
    );
}

Modules.layout = (page: ReactNode) => (
    <AdminLayout title="Module switches" showErrors>
        {page}
    </AdminLayout>
);
