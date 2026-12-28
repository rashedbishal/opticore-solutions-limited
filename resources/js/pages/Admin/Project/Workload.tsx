import type { ReactNode } from 'react';
import { Link, router } from '@inertiajs/react';
import { QUIET } from '@/cms-glass/buttons';
import AdminLayout from '@/components/Layout/AdminLayout';

interface Row {
    id: number;
    name: string;
    department: string;
    tasks: number;
    hours: number;
    capacity: number | null;
    weeks: number | null;
}

export default function Workload({
    rows,
    usual,
}: {
    rows: Row[];
    usual: number;
}) {
    return (
        <div className="mx-auto max-w-4xl space-y-4 text-sm text-zinc-300">
            <Link href="/admin/projects" className={QUIET}>
                ← Projects
            </Link>
            <h1 className="text-2xl font-bold text-white">Workload</h1>

            <p className="text-zinc-400">
                Estimated hours on unfinished tasks, against hours a week. Leave
                the box empty to use the usual {usual}.
            </p>
            <div className="overflow-x-auto">
                <table className="w-full text-left">
                    <thead className="text-xs text-zinc-500">
                        <tr>
                            <th className="py-2">Person</th>
                            <th>Department</th>
                            <th>Open tasks</th>
                            <th>Hours</th>
                            <th>Hours a week</th>
                            <th>Weeks of work</th>
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map((r) => (
                            <tr key={r.id} className="border-t border-white/5">
                                <td className="py-2">{r.name}</td>
                                <td>{r.department}</td>
                                <td>{r.tasks}</td>
                                <td>{r.hours}</td>
                                <td>
                                    <input
                                        aria-label={`Hours a week for ${r.name}`}
                                        type="number"
                                        min={0}
                                        max={80}
                                        defaultValue={r.capacity ?? ''}
                                        placeholder={String(usual)}
                                        onBlur={(e) =>
                                            e.target.value !==
                                                String(r.capacity ?? '') &&
                                            router.put(
                                                `/admin/projects/workload/${r.id}`,
                                                {
                                                    capacity:
                                                        e.target.value || null,
                                                },
                                                { preserveScroll: true },
                                            )
                                        }
                                        className="w-20 rounded border border-white/10 bg-transparent px-2"
                                    />
                                </td>
                                <td
                                    className={
                                        (r.weeks ?? 0) > 1
                                            ? 'text-amber-300'
                                            : ''
                                    }
                                >
                                    {r.weeks ?? '—'}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}

Workload.layout = (page: ReactNode) => (
    <AdminLayout title="Workload">{page}</AdminLayout>
);
