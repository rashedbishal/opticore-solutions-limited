import type { Props as TaskFormProps } from './Create';
import type { FormEvent, ReactNode } from 'react';
import { Link, router, useForm } from '@inertiajs/react';
import {
    AlertTriangle,
    Briefcase,
    CheckCircle,
    Eye,
    EyeOff,
    Loader2,
    Radio,
    Search,
    X,
} from 'lucide-react';
import { useState } from 'react';
import GlassSelect from '@/cms-glass/GlassSelect';
import {
    CmsDialogActions,
    CmsDialogHead,
    CmsPasswordField,
    DIALOG_DANGER_BUTTON,
} from '@/components/Admin/CmsDialog';
import CmsModal from '@/components/Admin/CmsModal';
import FormModal from '@/components/Admin/FormModal';
import RealtimeTableListener from '@/components/Admin/RealtimeTableListener';
import {
    AddAction,
    CancelAction,
    DeleteAction,
    EditAction,
    ViewAction,
} from '@/components/Admin/RowActions';
import AdminLayout from '@/components/Layout/AdminLayout';
import useEchoReady from '@/hooks/useEchoReady';
import adminRoutes from '@/routes/admin';
import { TaskForm } from './Create';

interface Task {
    id: number;
    order_number: string | null;
    client_name: string;
    client_email: string | null;
    category: string;
    sub_category?: {
        id: number;
        name: string;
    } | null;
    task_name: string;
    date: string | null;
    state: 'pending' | 'in progress' | 'delivered';
}

interface PaginationLink {
    url: string | null;
    label: string;
    active: boolean;
}

interface Filters {
    search?: string;
    state?: string;
}

interface Props {
    createOptions?: TaskFormProps;
    tasks: {
        data: Task[];
        links: PaginationLink[];
    };
    filters: Filters;
}

function decodePaginationLabel(label: string): string {
    return label.replace(/&laquo;/g, '«').replace(/&raquo;/g, '»');
}

export default function TaskIndex({ createOptions, tasks, filters }: Props) {
    const echoReady = useEchoReady();
    const [formOpen, setFormOpen] = useState(false);

    const [search, setSearch] = useState(filters.search ?? '');
    const [stateFilter, setStateFilter] = useState(filters.state ?? '');
    const hasActiveFilters = Boolean(filters.search || filters.state);

    function applyFilters(e: FormEvent) {
        e.preventDefault();
        const params: Record<string, string> = {};

        if (search.trim()) {
            params.search = search.trim();
        }

        if (stateFilter) {
            params.state = stateFilter;
        }

        router.get(adminRoutes.tasks.index.url(), params, {
            preserveState: true,
            preserveScroll: true,
            replace: true,
        });
    }

    function resetFilters() {
        setSearch('');
        setStateFilter('');
        router.get(
            adminRoutes.tasks.index.url(),
            {},
            {
                preserveState: true,
                preserveScroll: true,
                replace: true,
            },
        );
    }

    const [deleteTarget, setDeleteTarget] = useState<Task | null>(null);
    const [showPassword, setShowPassword] = useState(false);
    const [deliveryTarget, setDeliveryTarget] = useState<number | null>(null);
    const [showDeliveryPassword, setShowDeliveryPassword] = useState(false);

    const deleteForm = useForm<{ password: string }>({ password: '' });
    const deliveryForm = useForm<{ state: string; password: string }>({
        state: 'delivered',
        password: '',
    });

    const openDeleteFlow = (task: Task) => {
        deleteForm.reset();
        deleteForm.clearErrors();
        setShowPassword(false);
        setDeleteTarget(task);
    };

    const closeDeleteModal = () => {
        setDeleteTarget(null);
        deleteForm.reset();
        deleteForm.clearErrors();
        setShowPassword(false);
    };

    const submitDelete = (e: FormEvent) => {
        e.preventDefault();

        if (!deleteTarget) {
            return;
        }

        deleteForm.delete(adminRoutes.tasks.destroy.url(deleteTarget.id), {
            preserveScroll: true,
            onSuccess: closeDeleteModal,
        });
    };

    const closeDeliveryModal = () => {
        setDeliveryTarget(null);
        deliveryForm.reset();
        deliveryForm.clearErrors();
        setShowDeliveryPassword(false);
    };

    const submitDelivery = (e: FormEvent) => {
        e.preventDefault();

        if (deliveryTarget === null) {
            return;
        }

        deliveryForm.put(adminRoutes.tasks.update.url(deliveryTarget), {
            preserveScroll: true,
            onSuccess: closeDeliveryModal,
        });
    };

    const hasPagination = tasks.links.filter((l) => l.url !== null).length > 2;

    const handleStateChange = (id: number, newState: string) => {
        if (newState === 'delivered') {
            deliveryForm.reset();
            deliveryForm.clearErrors();
            setShowDeliveryPassword(false);
            setDeliveryTarget(id);

            return;
        }

        router.put(
            adminRoutes.tasks.update.url(id),
            { state: newState },
            { preserveScroll: true },
        );
    };

    return (
        <div className="space-y-6">
            {echoReady && (
                <RealtimeTableListener
                    channel="admin.tasks"
                    event="TaskCreated"
                    only={['tasks']}
                />
            )}
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                    <h1 className="text-2xl font-bold text-white">
                        Client Workflow Management
                    </h1>
                    <span className="flex items-center gap-1.5 font-mono text-[10px] tracking-widest text-emerald-400/60 uppercase">
                        <Radio className="h-3 w-3 animate-pulse" />
                        Live
                    </span>
                </div>
                <AddAction onClick={() => setFormOpen(true)} label="Add Task" />
                {createOptions && (
                    <FormModal
                        open={formOpen}
                        onClose={() => setFormOpen(false)}
                        title="Add Task"
                        width="max-w-3xl"
                    >
                        <TaskForm
                            {...createOptions}
                            onDone={() => setFormOpen(false)}
                        />
                    </FormModal>
                )}
            </div>

            {/* Search & Filter bar */}
            <div className="rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-3 backdrop-blur-sm sm:p-4">
                <form
                    onSubmit={applyFilters}
                    className="flex flex-wrap items-end gap-2"
                >
                    <div className="w-full shrink-0 sm:w-auto">
                        <label
                            htmlFor="task-index-status"
                            className="mb-0.5 block font-mono text-[10px] tracking-[0.18em] text-violet-400/60 uppercase"
                        >
                            Status
                        </label>
                        <GlassSelect
                            id="task-index-status"
                            aria-label="Status"
                            value={stateFilter}
                            onChange={(e) => setStateFilter(e.target.value)}
                            className="block w-full rounded-lg border border-white/8 bg-[#0a1224] px-2.5 py-1.5 text-xs text-white outline-none focus:border-violet-500/50 focus:bg-violet-500/5"
                        >
                            <option value="">All Statuses</option>
                            <option value="pending">Pending</option>
                            <option value="in progress">In Progress</option>
                            <option value="delivered">Delivered</option>
                        </GlassSelect>
                    </div>

                    <div className="min-w-48 flex-1">
                        <label
                            htmlFor="task-index-search"
                            className="mb-0.5 block font-mono text-[10px] tracking-[0.18em] text-violet-400/60 uppercase"
                        >
                            Search
                        </label>
                        <div className="relative">
                            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
                            <input
                                id="task-index-search"
                                type="text"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Client name, task name, email, order #"
                                className="block w-full rounded-lg border border-white/8 bg-white/4 py-1.5 pr-3 pl-8 text-xs text-white placeholder-white/20 transition-all outline-none focus:border-violet-500/50 focus:bg-violet-500/5"
                            />
                        </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                        <button
                            type="submit"
                            className="rounded-lg border border-violet-500/30 bg-violet-500/10 px-3 py-1.5 text-xs font-medium text-violet-300 transition-colors hover:bg-violet-500/20"
                        >
                            Apply
                        </button>
                        {hasActiveFilters && (
                            <button
                                type="button"
                                onClick={resetFilters}
                                title="Reset filters"
                                className="flex items-center justify-center rounded-lg border border-white/8 bg-white/4 p-1.5 text-zinc-400 transition-colors hover:bg-white/8 hover:text-white"
                            >
                                <X className="h-3.5 w-3.5" />
                            </button>
                        )}
                    </div>
                </form>
            </div>

            <div className="relative overflow-x-auto rounded-xl border border-violet-500/15 bg-[#060c1a]/80 backdrop-blur-sm">
                <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-violet-500/40 to-transparent" />
                <table className="min-w-full">
                    <thead>
                        <tr className="border-b border-violet-500/10 bg-violet-500/5">
                            <th className="px-3 py-3 text-left font-mono text-[10px] font-medium tracking-[0.18em] whitespace-nowrap text-violet-400/60 uppercase first:pl-6">
                                Order #
                            </th>
                            <th className="px-3 py-3 text-left font-mono text-[10px] font-medium tracking-[0.18em] whitespace-nowrap text-violet-400/60 uppercase first:pl-6">
                                Client
                            </th>
                            <th className="px-3 py-3 text-left font-mono text-[10px] font-medium tracking-[0.18em] whitespace-nowrap text-violet-400/60 uppercase first:pl-6">
                                Task Info
                            </th>
                            <th className="px-3 py-3 text-left font-mono text-[10px] font-medium tracking-[0.18em] whitespace-nowrap text-violet-400/60 uppercase first:pl-6">
                                Category
                            </th>
                            <th className="px-3 py-3 text-left font-mono text-[10px] font-medium tracking-[0.18em] whitespace-nowrap text-violet-400/60 uppercase first:pl-6">
                                Date
                            </th>
                            <th className="px-3 py-3 text-left font-mono text-[10px] font-medium tracking-[0.18em] whitespace-nowrap text-violet-400/60 uppercase first:pl-6">
                                Status
                            </th>
                            <th className="py-3 pr-6 pl-3 text-right font-mono text-[10px] font-medium tracking-[0.18em] whitespace-nowrap text-violet-400/60 uppercase">
                                Actions
                            </th>
                        </tr>
                    </thead>
                    <tbody>
                        {tasks.data.map((task) => (
                            <tr
                                key={task.id}
                                className="border-b border-white/4 transition-colors last:border-0 hover:bg-violet-500/5"
                            >
                                <td className="px-3 py-4 whitespace-nowrap first:pl-6">
                                    <span className="font-mono text-sm font-semibold text-violet-400">
                                        {task.order_number ?? '—'}
                                    </span>
                                </td>
                                <td className="px-3 py-4 whitespace-nowrap first:pl-6">
                                    <div className="flex flex-col">
                                        <span className="text-sm font-medium text-white">
                                            {task.client_name}
                                        </span>
                                        <span className="text-xs text-zinc-400">
                                            {task.client_email}
                                        </span>
                                    </div>
                                </td>
                                <td className="min-w-48 px-3 py-4">
                                    <div className="flex items-center gap-2">
                                        <Briefcase className="h-4 w-4 shrink-0 text-zinc-500" />
                                        <span className="text-sm text-white">
                                            {task.task_name}
                                        </span>
                                    </div>
                                </td>
                                <td className="px-3 py-4 whitespace-nowrap first:pl-6">
                                    <div className="flex flex-col">
                                        <span className="text-sm text-zinc-300 capitalize">
                                            {task.category.replace(/-/g, ' ')}
                                        </span>
                                        {task.sub_category && (
                                            <span className="text-xs text-zinc-500">
                                                {task.sub_category.name}
                                            </span>
                                        )}
                                    </div>
                                </td>
                                <td className="px-3 py-4 text-sm whitespace-nowrap text-zinc-300 first:pl-6">
                                    {task.date}
                                </td>
                                <td className="px-3 py-4 whitespace-nowrap first:pl-6">
                                    <GlassSelect
                                        aria-label="Task status"
                                        value={task.state}
                                        onChange={(e) =>
                                            handleStateChange(
                                                task.id,
                                                e.target.value,
                                            )
                                        }
                                        className={`w-32 rounded-lg border border-white/8 bg-[#060c1a] px-3 py-1.5 text-sm font-medium outline-none focus:border-violet-500/50 ${
                                            task.state === 'pending'
                                                ? 'text-yellow-400'
                                                : task.state === 'in progress'
                                                  ? 'text-blue-400'
                                                  : 'text-emerald-400'
                                        }`}
                                    >
                                        <option
                                            value="pending"
                                            className="text-white"
                                        >
                                            Pending
                                        </option>
                                        <option
                                            value="in progress"
                                            className="text-white"
                                        >
                                            In Progress
                                        </option>
                                        <option
                                            value="delivered"
                                            className="text-white"
                                        >
                                            Delivered
                                        </option>
                                    </GlassSelect>
                                </td>
                                <td className="py-4 pr-6 pl-3 text-right text-sm whitespace-nowrap">
                                    <div className="flex items-center justify-end gap-3">
                                        <ViewAction
                                            href={adminRoutes.tasks.show.url(
                                                task.id,
                                            )}
                                        />
                                        <EditAction
                                            href={adminRoutes.tasks.edit.url(
                                                task.id,
                                            )}
                                        />
                                        <DeleteAction
                                            onClick={() => openDeleteFlow(task)}
                                        />
                                    </div>
                                </td>
                            </tr>
                        ))}
                        {tasks.data.length === 0 && (
                            <tr>
                                <td
                                    colSpan={7}
                                    className="px-6 py-16 text-center"
                                >
                                    <p className="text-sm text-zinc-500">
                                        No tasks found
                                    </p>
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            {hasPagination && (
                <div className="flex flex-wrap items-center justify-center gap-1 pt-2">
                    {tasks.links.map((link, i) => {
                        const label = decodePaginationLabel(link.label);

                        if (!link.url) {
                            return (
                                <span
                                    key={i}
                                    className="flex h-9 min-w-9 items-center justify-center rounded-lg px-3 text-sm text-zinc-600"
                                >
                                    {label}
                                </span>
                            );
                        }

                        return (
                            <Link
                                key={i}
                                href={link.url}
                                className={`flex h-9 min-w-9 items-center justify-center rounded-lg px-3 text-sm font-medium transition-colors ${
                                    link.active
                                        ? 'border border-violet-500/30 bg-violet-500/10 text-violet-300'
                                        : 'border border-white/8 bg-white/4 text-zinc-400 hover:bg-white/8'
                                }`}
                            >
                                {label}
                            </Link>
                        );
                    })}
                </div>
            )}

            <CmsModal
                open={!!deleteTarget}
                onClose={closeDeleteModal}
                label="Delete task"
                className="max-w-md"
                z="z-50"
            >
                {deleteTarget && (
                    <>
                        <CmsDialogHead
                            tone="danger"
                            icon={AlertTriangle}
                            title="Delete Task"
                        >
                            This will permanently delete{' '}
                            <span className="font-semibold text-white">
                                {deleteTarget.task_name}
                            </span>{' '}
                            for {deleteTarget.client_name}. This cannot be
                            undone.
                        </CmsDialogHead>

                        <form onSubmit={submitDelete} className="mt-5">
                            <CmsPasswordField
                                id="task-delete-password"
                                label="Mother admin password"
                                value={deleteForm.data.password}
                                onChange={(v) =>
                                    deleteForm.setData('password', v)
                                }
                                placeholder="Mother admin password"
                                error={deleteForm.errors.password}
                                shown={showPassword}
                                onToggle={() => setShowPassword((p) => !p)}
                            />

                            <CmsDialogActions>
                                <CancelAction
                                    label="Abort"
                                    onClick={closeDeleteModal}
                                />
                                <button
                                    type="submit"
                                    disabled={
                                        deleteForm.processing ||
                                        !deleteForm.data.password
                                    }
                                    className={DIALOG_DANGER_BUTTON}
                                >
                                    {deleteForm.processing ? (
                                        <>
                                            <Loader2 className="h-4 w-4 animate-spin" />
                                            Purging...
                                        </>
                                    ) : (
                                        'Delete Task'
                                    )}
                                </button>
                            </CmsDialogActions>
                        </form>
                    </>
                )}
            </CmsModal>

            {deliveryTarget !== null && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
                    <div className="relative w-full max-w-md overflow-hidden rounded-2xl border border-violet-500/20 bg-[#060c1a] p-6 shadow-2xl">
                        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-emerald-500/40 to-transparent" />

                        <div className="mb-5 flex items-center gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-500/15">
                                <CheckCircle className="h-5 w-5 text-emerald-400" />
                            </div>
                            <div>
                                <h3 className="font-semibold text-white">
                                    Confirm Delivery
                                </h3>
                                <p className="text-xs text-zinc-500">
                                    This notifies the client
                                </p>
                            </div>
                        </div>

                        <p className="mb-4 text-sm text-zinc-300">
                            Marking this task as delivered will notify the
                            client and start their 24-hour review window. Enter
                            your admin password to confirm.
                        </p>

                        <form onSubmit={submitDelivery}>
                            <div className="relative mb-4">
                                <input
                                    aria-label="Your admin password"
                                    type={
                                        showDeliveryPassword
                                            ? 'text'
                                            : 'password'
                                    }
                                    value={deliveryForm.data.password}
                                    onChange={(e) =>
                                        deliveryForm.setData(
                                            'password',
                                            e.target.value,
                                        )
                                    }
                                    placeholder="Your admin password"
                                    autoFocus
                                    className="block w-full rounded-lg border border-white/8 bg-white/4 py-2.5 pr-10 pl-4 text-sm text-white placeholder-white/20 transition-all outline-none focus:border-emerald-500/50 focus:bg-emerald-500/5"
                                />
                                <button
                                    type="button"
                                    onClick={() =>
                                        setShowDeliveryPassword((p) => !p)
                                    }
                                    className="absolute top-1/2 right-3 -translate-y-1/2 text-zinc-500 hover:text-zinc-300"
                                >
                                    {showDeliveryPassword ? (
                                        <EyeOff className="h-4 w-4" />
                                    ) : (
                                        <Eye className="h-4 w-4" />
                                    )}
                                </button>
                                {deliveryForm.errors.password && (
                                    <p className="mt-1.5 font-mono text-[10px] text-red-400">
                                        {deliveryForm.errors.password}
                                    </p>
                                )}
                            </div>

                            <div className="flex gap-3">
                                <CancelAction
                                    label="Cancel"
                                    onClick={closeDeliveryModal}
                                />
                                <button
                                    type="submit"
                                    disabled={
                                        deliveryForm.processing ||
                                        !deliveryForm.data.password
                                    }
                                    className="relative flex-1 overflow-hidden rounded-lg border border-emerald-500/30 bg-gradient-to-br from-emerald-600 to-teal-500 px-4 py-2.5 text-sm font-semibold text-white shadow-[0_0_18px_rgba(16,185,129,0.28),inset_0_1px_0_rgba(255,255,255,0.1)] transition-all before:pointer-events-none before:absolute before:inset-0 before:-translate-x-full before:-skew-x-12 before:bg-gradient-to-r before:from-transparent before:via-white/10 before:to-transparent before:transition-transform before:duration-500 hover:border-emerald-400/50 hover:from-emerald-500 hover:to-teal-400 hover:shadow-[0_0_28px_rgba(16,185,129,0.5),inset_0_1px_0_rgba(255,255,255,0.15)] hover:before:translate-x-full disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                    {deliveryForm.processing
                                        ? 'Confirming...'
                                        : 'Mark as Delivered'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}

TaskIndex.layout = (page: ReactNode) => (
    <AdminLayout title="Client Workflow Management" fullWidth>
        {page}
    </AdminLayout>
);
