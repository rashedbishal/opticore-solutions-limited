import type { ReactNode } from 'react';
import { Link, router } from '@inertiajs/react';
import { QUIET, QUIET_DANGER } from '@/cms-glass/buttons';
import AdminLayout from '@/components/Layout/AdminLayout';
import { ask } from '@/lib/ask';
import adminRoutes from '@/routes/admin';

interface Props {
    project: { id: string; name: string };
    folders: Record<string, string>;
    files: {
        id: number;
        folder: string;
        name: string;
        by: string | null;
        on: string;
    }[];
}

const routes = adminRoutes.projects.files;

export default function Files({ project, folders, files }: Props) {
    return (
        <div className="mx-auto max-w-4xl space-y-4 text-sm text-zinc-300">
            <h1 className="text-2xl font-bold text-white">
                Files: {project.name}
            </h1>
            <p className="text-zinc-500">
                For the team only. Clients see just the files released to them.
            </p>
            {Object.entries(folders).map(([key, label]) => (
                <div
                    key={key}
                    className="rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-4"
                >
                    <h2 className="mb-2 font-bold text-white">{label}</h2>
                    {files
                        .filter((f) => f.folder === key)
                        .map((f) => (
                            <p key={f.id} className="flex gap-3">
                                <a
                                    href={routes.download.url(f.id)}
                                    className="flex-1 text-cyan-300"
                                >
                                    {f.name}
                                </a>
                                <span className="text-xs text-zinc-500">
                                    {f.by} · {f.on}
                                </span>
                                <button
                                    type="button"
                                    className={QUIET_DANGER}
                                    onClick={async () =>
                                        (await ask(`Delete ${f.name}?`, {
                                            yes: 'Delete file',
                                            danger: true,
                                        })) &&
                                        router.delete(
                                            routes.destroy.url(f.id),
                                            {
                                                preserveScroll: true,
                                            },
                                        )
                                    }
                                >
                                    Delete
                                </button>
                            </p>
                        ))}
                    <input
                        type="file"
                        aria-label={`Upload to ${label}`}
                        className="mt-2 text-xs"
                        onChange={(e) => {
                            const file = e.target.files?.[0];

                            if (file) {
                                router.post(
                                    routes.store.url(project.id),
                                    { folder: key, file },
                                    {
                                        forceFormData: true,
                                        preserveScroll: true,
                                    },
                                );
                                e.target.value = '';
                            }
                        }}
                    />
                </div>
            ))}
            <Link
                href={adminRoutes.projects.show.url(project.id)}
                className={QUIET}
            >
                ← Project
            </Link>
        </div>
    );
}

Files.layout = (page: ReactNode) => (
    <AdminLayout title="Project files">{page}</AdminLayout>
);
