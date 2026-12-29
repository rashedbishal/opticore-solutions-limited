import type { ReactNode } from 'react';
import { Link, router } from '@inertiajs/react';
import { Settings, X } from 'lucide-react';
import { useState } from 'react';
import { QUIET } from '@/cms-glass/buttons';
import GlassSelect from '@/cms-glass/GlassSelect';
import PageLinks from '@/components/Admin/PageLinks';
import { AddAction } from '@/components/Admin/RowActions';
import AdminLayout from '@/components/Layout/AdminLayout';
import StatusChip from '@/components/UI/StatusChip';
import adminRoutes from '@/routes/admin';

interface Row {
    id: number;
    code: string;
    name: string;
    department: string;
    designation: string;
    type: string;
    manager: string | null;
    status: string;
    suspended?: boolean;
    team_leader: boolean;
}

const HEAD =
    'px-6 py-3 text-left font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/60 uppercase';

const STATUSES: Record<string, string> = {
    active: 'Working',
    offboarding: 'Leaving',
    suspended: 'Suspended',
    former: 'Left',
};

export default function EmployeeIndex({
    employees,
    departments,
    department,
    filters,
    paging,
    can,
}: {
    employees: Row[];
    departments: { id: number; name: string }[];
    department: number | null;
    can: { accounts: boolean; discipline: boolean };
    filters: { q: string; status: string };
    paging: {
        total: number;
        from: number | null;
        to: number | null;
        links: { url: string | null; label: string; active: boolean }[];
    };
}) {
    const [picked, setPicked] = useState<number[]>([]);
    const [reason, setReason] = useState('');
    const [search, setSearch] = useState(filters.q);
    const apply = (next: {
        q?: string;
        status?: string;
        department?: string;
    }) => {
        const query: Record<string, string> = {
            q: next.q ?? search,
            status: next.status ?? filters.status,
            department: next.department ?? String(department ?? ''),
        };

        router.get(
            adminRoutes.employees.index.url(),
            Object.fromEntries(Object.entries(query).filter(([, v]) => v)),
            { preserveState: true, replace: true },
        );
    };

    const picks = employees.filter((e) => picked.includes(e.id));
    const pickedActive = picks.filter((e) => !e.suspended).map((e) => e.id);
    const pickedSuspended = picks.filter((e) => e.suspended).map((e) => e.id);
    const filtering = Boolean(filters.q || filters.status || department);

    const clearFilters = () => {
        setSearch('');
        router.get(
            adminRoutes.employees.index.url(),
            {},
            { preserveState: true, replace: true },
        );
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <h1 className="text-2xl font-bold text-white">Employees</h1>
                <div className="flex gap-3">
                    <Link
                        href={adminRoutes.auditLog.index.url()}
                        className="flex items-center gap-2 rounded-lg border border-white/10 px-4 py-2.5 text-sm text-zinc-200"
                    >
                        Change history
                    </Link>
                    <Link
                        href={adminRoutes.staffChat.index.url()}
                        className="flex items-center gap-2 rounded-lg border border-white/10 px-4 py-2.5 text-sm text-zinc-200"
                    >
                        Staff chat archive
                    </Link>
                    {can.discipline && (
                        <Link
                            href="/admin/employees/discipline"
                            className={QUIET}
                        >
                            Warnings
                        </Link>
                    )}
                    <Link
                        href={adminRoutes.employees.paperwork.index.url()}
                        className="flex items-center gap-2 rounded-lg border border-white/10 px-4 py-2.5 text-sm text-zinc-200"
                    >
                        Letters and change requests
                    </Link>
                    <Link
                        href={adminRoutes.employees.documents.index.url()}
                        className="flex items-center gap-2 rounded-lg border border-white/10 px-4 py-2.5 text-sm text-zinc-200"
                    >
                        Documents and policies
                    </Link>
                    <Link
                        href={adminRoutes.employees.setup.index.url()}
                        className="flex items-center gap-2 rounded-lg border border-white/10 px-4 py-2.5 text-sm text-zinc-200"
                    >
                        <Settings className="h-4 w-4" /> Departments and titles
                    </Link>
                    {can.accounts && (
                        <AddAction
                            href={adminRoutes.employees.create.url()}
                            label="Add employee"
                        />
                    )}
                </div>
            </div>

            <form
                className="flex flex-wrap items-center gap-3"
                onSubmit={(e) => {
                    e.preventDefault();
                    apply({ q: search });
                }}
            >
                <div className="relative">
                    <input
                        type="search"
                        aria-label="Search employees"
                        placeholder="Search name, ID, e-mail or phone"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="min-w-64 rounded-lg border border-white/10 bg-white/4 py-2 pr-9 pl-3 text-sm text-white [&::-webkit-search-cancel-button]:hidden"
                    />
                    {search && (
                        <button
                            type="button"
                            aria-label="Clear the search text"
                            data-plain
                            onClick={() => {
                                setSearch('');

                                if (filters.q) {
                                    apply({ q: '' });
                                }
                            }}
                            className="absolute top-1/2 right-1 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-zinc-400 hover:text-white"
                        >
                            <X className="h-4 w-4" />
                        </button>
                    )}
                </div>
                <label
                    htmlFor="department_filter"
                    className="text-sm text-zinc-400"
                >
                    Department
                </label>
                <GlassSelect
                    id="department_filter"
                    value={department ?? ''}
                    onChange={(e) => apply({ department: e.target.value })}
                    className="rounded-lg border border-white/10 bg-white/4 px-3 py-2 text-sm text-white"
                >
                    <option value="">All</option>
                    {departments.map((d) => (
                        <option key={d.id} value={d.id}>
                            {d.name}
                        </option>
                    ))}
                </GlassSelect>
                <GlassSelect
                    aria-label="Filter by status"
                    value={filters.status}
                    onChange={(e) => apply({ status: e.target.value })}
                    className="rounded-lg border border-white/10 bg-white/4 px-3 py-2 text-sm text-white"
                >
                    <option value="">Any status</option>
                    {Object.entries(STATUSES).map(([key, label]) => (
                        <option key={key} value={key}>
                            {label}
                        </option>
                    ))}
                </GlassSelect>
                <button
                    type="submit"
                    className="rounded-lg border border-violet-400/30 bg-violet-600 px-4 py-2 text-sm font-semibold text-white"
                >
                    Search
                </button>
                {filtering && (
                    <button
                        type="button"
                        onClick={clearFilters}
                        className="rounded-lg px-2 py-2 text-sm text-cyan-300 hover:text-cyan-200"
                    >
                        Clear filters
                    </button>
                )}
            </form>

            {can.accounts && picked.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 text-sm text-zinc-300">
                    {picked.length} selected
                    {pickedActive.length > 0 && (
                        <input
                            aria-label="Reason for suspending"
                            placeholder="Reason (needed to suspend)"
                            value={reason}
                            onChange={(e) => setReason(e.target.value)}
                            className="rounded-lg border border-white/8 bg-white/4 px-3 py-1.5 text-white"
                        />
                    )}
                    {pickedActive.length > 0 && (
                        <button
                            type="button"
                            disabled={!reason}
                            className="rounded-lg border border-red-500/40 px-3 py-1.5 text-red-300 disabled:opacity-40"
                            onClick={() =>
                                router.post(
                                    '/admin/employees/suspend',
                                    { ids: pickedActive, reason },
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
                            Suspend
                        </button>
                    )}
                    {pickedSuspended.length > 0 && (
                        <button
                            type="button"
                            className="rounded-lg border border-white/10 px-3 py-1.5"
                            onClick={() =>
                                router.post(
                                    '/admin/employees/reinstate',
                                    { ids: pickedSuspended },
                                    {
                                        preserveScroll: true,
                                        onSuccess: () => setPicked([]),
                                    },
                                )
                            }
                        >
                            Switch back on
                        </button>
                    )}
                </div>
            )}

            <div className="overflow-x-auto rounded-xl border border-violet-500/15 bg-[#060c1a]/80">
                <table className="min-w-full">
                    <thead>
                        <tr className="border-b border-violet-500/10 bg-violet-500/5">
                            <th className={HEAD}>
                                <span className="sr-only">Select</span>
                            </th>
                            <th className={HEAD}>ID</th>
                            <th className={HEAD}>Name</th>
                            <th className={HEAD}>Department</th>
                            <th className={HEAD}>Job title</th>
                            <th className={HEAD}>Type</th>
                            <th className={HEAD}>Reports to</th>
                            <th className={HEAD}>Status</th>
                        </tr>
                    </thead>
                    <tbody>
                        {employees.length === 0 && (
                            <tr>
                                <td
                                    colSpan={8}
                                    className="px-6 py-8 text-center text-sm text-zinc-500"
                                >
                                    {filters.q || filters.status || department
                                        ? 'Nobody matches.'
                                        : 'No employees yet.'}
                                </td>
                            </tr>
                        )}
                        {employees.map((employee) => (
                            <tr
                                key={employee.id}
                                className="border-b border-white/4 last:border-0 hover:bg-violet-500/5"
                            >
                                <td className="px-6 py-2">
                                    <input
                                        type="checkbox"
                                        disabled={!can.accounts}
                                        aria-label={`Select ${employee.name}`}
                                        checked={picked.includes(employee.id)}
                                        onChange={(e) =>
                                            setPicked(
                                                e.target.checked
                                                    ? [...picked, employee.id]
                                                    : picked.filter(
                                                          (id) =>
                                                              id !==
                                                              employee.id,
                                                      ),
                                            )
                                        }
                                    />
                                </td>
                                <td className="px-6 py-2 text-sm whitespace-nowrap text-zinc-400">
                                    {employee.code}
                                </td>
                                <td className="px-6 py-2 text-sm">
                                    <Link
                                        href={adminRoutes.employees.edit.url(
                                            employee.id,
                                        )}
                                        className="text-cyan-300 hover:text-cyan-200"
                                    >
                                        {employee.name}
                                    </Link>
                                    {employee.team_leader && (
                                        <span className="ml-2 rounded bg-violet-500/20 px-1.5 text-xs text-violet-200">
                                            Team Leader
                                        </span>
                                    )}
                                </td>
                                <td className="px-6 py-2 text-sm text-zinc-300">
                                    {employee.department}
                                </td>
                                <td className="px-6 py-2 text-sm text-zinc-300">
                                    {employee.designation}
                                </td>
                                <td className="px-6 py-2 text-sm text-zinc-400">
                                    {employee.type}
                                </td>
                                <td className="px-6 py-2 text-sm text-zinc-400">
                                    {employee.manager ?? '—'}
                                </td>
                                <td className="px-6 py-2 text-sm">
                                    <StatusChip
                                        status={
                                            employee.suspended
                                                ? 'suspended'
                                                : employee.status
                                        }
                                    />
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            <PageLinks paging={paging} noun="employees" />
        </div>
    );
}

EmployeeIndex.layout = (page: ReactNode) => (
    <AdminLayout title="Employees" showErrors>
        {page}
    </AdminLayout>
);
