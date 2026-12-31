import type { FormEvent, ReactNode } from 'react';
import { Link, router, useForm } from '@inertiajs/react';
import {
    AlertTriangle,
    Loader2,
    Radio,
    Search,
    SlidersHorizontal,
    Trash2,
    X,
} from 'lucide-react';
import { useState } from 'react';
import GlassDate from '@/cms-glass/GlassDate';
import GlassSelect from '@/cms-glass/GlassSelect';
import {
    CmsDialogActions,
    CmsDialogHead,
    CmsPasswordField,
    DIALOG_DANGER_BUTTON,
} from '@/components/Admin/CmsDialog';
import CmsModal from '@/components/Admin/CmsModal';
import RealtimeTableListener from '@/components/Admin/RealtimeTableListener';
import Reveal from '@/components/Admin/Reveal';
import { CancelAction } from '@/components/Admin/RowActions';
import AdminLayout from '@/components/Layout/AdminLayout';
import StatusChip from '@/components/UI/StatusChip';
import useEchoReady from '@/hooks/useEchoReady';
import adminRoutes from '@/routes/admin';

interface Order {
    id: number;
    order_number: string | null;
    name: string | null;
    email: string | null;
    phone: string | null;
    amount: number | null;
    currency: string | null;
    status: string | null;
    transaction_id: string | null;
    category: string | null;
    subcategory_name: string | null;
    address: string | null;
    created_at: string;
}

interface PaginationLink {
    url: string | null;
    label: string;
    active: boolean;
}

interface Filters {
    status?: string;
    date_from?: string;
    date_to?: string;
    search?: string;
    customer?: string;
    transaction_id?: string;
    category?: string;
    subcategory_id?: string;
    amount_min?: string;
    amount_max?: string;
}

interface FilterOptions {
    categories: { slug: string; label: string }[];
    subcategories: { id: number; name: string; category_slug: string }[];
}

interface Props {
    orders: {
        data: Order[];
        links: PaginationLink[];
        total: number;
    };
    filters: Filters;
    filterOptions: FilterOptions;
}

const STATUS_OPTIONS = [
    'Pending',
    'Processing',
    'Complete',
    'Failed',
    'Cancelled',
];

type ErasableStatus = 'Pending' | 'Failed';

type ClearAllStep = 'warning' | 'admin' | 'mother';

const inputClasses =
    'block w-full rounded-lg border border-white/8 bg-white/4 px-2.5 py-1.5 text-xs text-white placeholder-white/20 transition-all outline-none focus:border-violet-500/50 focus:bg-violet-500/5';

const labelClasses =
    'mb-0.5 block font-mono text-[10px] tracking-[0.18em] text-violet-400/60 uppercase';

function decodePaginationLabel(label: string): string {
    return label.replace(/&laquo;/g, '«').replace(/&raquo;/g, '»');
}

function formatDate(iso: string): string {
    return new Date(iso).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
    });
}

function formatCategory(category: string): string {
    return category
        .split('-')
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(' ');
}

function StatusBadge({ status }: { status: string | null }) {
    return <StatusChip status={status} />;
}

const HEADERS = [
    'Order Number',
    'Customer',
    'Amount',
    'Category',
    'Subcategory',
    'Payment Status',
    'Transaction ID',
    'Date',
];

const EMPTY_FILTERS: Required<Filters> = {
    status: '',
    date_from: '',
    date_to: '',
    search: '',
    customer: '',
    transaction_id: '',
    category: '',
    subcategory_id: '',
    amount_min: '',
    amount_max: '',
};

export default function OrderIndex({ orders, filters, filterOptions }: Props) {
    const echoReady = useEchoReady();

    const [filterForm, setFilterForm] = useState<Required<Filters>>({
        ...EMPTY_FILTERS,
        ...filters,
    });

    const [showAdvanced, setShowAdvanced] = useState(
        Boolean(
            filters.customer ||
            filters.transaction_id ||
            filters.category ||
            filters.subcategory_id ||
            filters.amount_min ||
            filters.amount_max,
        ),
    );

    const [eraseTarget, setEraseTarget] = useState<ErasableStatus | null>(null);
    const [showPassword, setShowPassword] = useState(false);

    const eraseForm = useForm<{
        status: ErasableStatus | '';
        password: string;
    }>({
        status: '',
        password: '',
    });

    const hasPagination = orders.links.filter((l) => l.url !== null).length > 2;
    const hasActiveFilters = Object.values(filters).some((value) =>
        Boolean(value),
    );

    function applyFilters(e: FormEvent) {
        e.preventDefault();

        const params = Object.fromEntries(
            Object.entries(filterForm).filter(([, value]) => value !== ''),
        );

        router.get(adminRoutes.orders.index.url(), params, {
            preserveState: true,
            preserveScroll: true,
            replace: true,
        });
    }

    function resetFilters() {
        setFilterForm(EMPTY_FILTERS);

        router.get(
            adminRoutes.orders.index.url(),
            {},
            {
                preserveState: true,
                preserveScroll: true,
                replace: true,
            },
        );
    }

    function handleCategoryChange(category: string) {
        setFilterForm((f) => {
            const subcategoryStillValid = filterOptions.subcategories.some(
                (s) =>
                    String(s.id) === f.subcategory_id &&
                    s.category_slug === category,
            );

            return {
                ...f,
                category,
                subcategory_id: subcategoryStillValid ? f.subcategory_id : '',
            };
        });
    }

    function openEraseFlow(status: ErasableStatus) {
        eraseForm.reset();
        eraseForm.clearErrors();
        eraseForm.setData('status', status);
        setShowPassword(false);
        setEraseTarget(status);
    }

    function closeEraseModal() {
        setEraseTarget(null);
        eraseForm.reset();
        eraseForm.clearErrors();
        setShowPassword(false);
    }

    function submitErase(e: FormEvent) {
        e.preventDefault();

        eraseForm.delete(adminRoutes.orders.erase.url(), {
            preserveScroll: true,
            onSuccess: closeEraseModal,
        });
    }

    const [clearAllStep, setClearAllStep] = useState<ClearAllStep | null>(null);
    const [showAdminPassword, setShowAdminPassword] = useState(false);
    const [showMotherPassword, setShowMotherPassword] = useState(false);

    const clearAllForm = useForm<{
        admin_password: string;
        mother_password: string;
    }>({
        admin_password: '',
        mother_password: '',
    });

    // If the mother-admin password fails, bounce back to the admin step so
    // the user sees the admin_password error without losing their mother
    // password entry.
    const clearAllDisplayStep: ClearAllStep | null =
        clearAllStep === 'mother' && clearAllForm.errors.admin_password
            ? 'admin'
            : clearAllStep;

    function openClearAllFlow() {
        clearAllForm.reset();
        clearAllForm.clearErrors();
        setShowAdminPassword(false);
        setShowMotherPassword(false);
        setClearAllStep('warning');
    }

    function closeClearAllModal() {
        setClearAllStep(null);
        clearAllForm.reset();
        clearAllForm.clearErrors();
        setShowAdminPassword(false);
        setShowMotherPassword(false);
    }

    function proceedToAdminPassword() {
        setClearAllStep('admin');
    }

    function proceedToMotherPassword(e: FormEvent) {
        e.preventDefault();
        clearAllForm.clearErrors('admin_password');
        setClearAllStep('mother');
    }

    function submitClearAll(e: FormEvent) {
        e.preventDefault();

        clearAllForm.delete(adminRoutes.orders.clearAll.url(), {
            preserveScroll: true,
            onSuccess: closeClearAllModal,
        });
    }

    return (
        <div className="space-y-6">
            {echoReady && (
                <>
                    <RealtimeTableListener
                        channel="admin.orders"
                        event="OrderCreated"
                        only={['orders']}
                    />
                    <RealtimeTableListener
                        channel="admin.orders"
                        event="OrderUpdated"
                        only={['orders']}
                    />
                </>
            )}
            <div className="flex items-center justify-between gap-4">
                <h1 className="text-2xl font-bold text-white">Orders</h1>
                <span className="flex items-center gap-1.5 font-mono text-[10px] tracking-widest text-emerald-400/60 uppercase">
                    <Radio className="h-3 w-3 animate-pulse" />
                    Live
                </span>
            </div>

            {/* Filters + Erase Actions */}
            <div className="rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-3 backdrop-blur-sm sm:p-4">
                <form onSubmit={applyFilters} className="space-y-3">
                    <div className="flex flex-wrap items-end gap-2">
                        <div className="shrink-0">
                            <label
                                htmlFor="order-index-status"
                                className={labelClasses}
                            >
                                Status
                            </label>
                            <GlassSelect
                                id="order-index-status"
                                aria-label="Status"
                                value={filterForm.status}
                                onChange={(e) =>
                                    setFilterForm((f) => ({
                                        ...f,
                                        status: e.target.value,
                                    }))
                                }
                                className={`${inputClasses} bg-[#0a1224]`}
                            >
                                <option value="" className="bg-[#0a1224]">
                                    All Statuses
                                </option>
                                {STATUS_OPTIONS.map((status) => (
                                    <option
                                        key={status}
                                        value={status}
                                        className="bg-[#0a1224]"
                                    >
                                        {status}
                                    </option>
                                ))}
                            </GlassSelect>
                        </div>

                        <div className="w-40">
                            <label
                                htmlFor="order-index-from"
                                className={labelClasses}
                            >
                                From
                            </label>
                            <GlassDate
                                id="order-index-from"
                                aria-label="From"
                                type="date"
                                value={filterForm.date_from}
                                onChange={(e) =>
                                    setFilterForm((f) => ({
                                        ...f,
                                        date_from: e.target.value,
                                    }))
                                }
                                className={inputClasses}
                            />
                        </div>

                        <div className="w-40">
                            <label
                                htmlFor="order-index-to"
                                className={labelClasses}
                            >
                                To
                            </label>
                            <GlassDate
                                id="order-index-to"
                                aria-label="To"
                                type="date"
                                value={filterForm.date_to}
                                onChange={(e) =>
                                    setFilterForm((f) => ({
                                        ...f,
                                        date_to: e.target.value,
                                    }))
                                }
                                className={inputClasses}
                            />
                        </div>

                        <div className="min-w-40 flex-1">
                            <label
                                htmlFor="order-index-search"
                                className={labelClasses}
                            >
                                Search
                            </label>
                            <div className="relative">
                                <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
                                <input
                                    id="order-index-search"
                                    type="text"
                                    value={filterForm.search}
                                    onChange={(e) =>
                                        setFilterForm((f) => ({
                                            ...f,
                                            search: e.target.value,
                                        }))
                                    }
                                    placeholder="Name, email, transaction ID"
                                    className={`${inputClasses} pl-8`}
                                />
                            </div>
                        </div>

                        <div className="flex basis-full items-center justify-end gap-1.5 border-t border-white/10 pt-3 sm:ml-auto sm:basis-auto sm:justify-start sm:border-t-0 sm:border-l sm:pt-0 sm:pl-3">
                            <button
                                type="submit"
                                className="rounded-lg border border-violet-500/30 bg-violet-500/10 px-3 py-1.5 text-xs font-medium text-violet-300 transition-colors hover:bg-violet-500/20"
                            >
                                Apply
                            </button>
                            <button
                                type="button"
                                onClick={() => setShowAdvanced((v) => !v)}
                                title={
                                    showAdvanced
                                        ? 'Hide more filters'
                                        : 'Show more filters'
                                }
                                className={`flex items-center justify-center rounded-lg border p-1.5 transition-colors ${
                                    showAdvanced
                                        ? 'border-violet-500/30 bg-violet-500/10 text-violet-300'
                                        : 'border-white/8 bg-white/4 text-zinc-400 hover:bg-white/8 hover:text-white'
                                }`}
                            >
                                <SlidersHorizontal className="h-3.5 w-3.5" />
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

                        <div className="flex flex-wrap items-center gap-1.5">
                            <button
                                type="button"
                                onClick={() => openEraseFlow('Pending')}
                                title="Erase Pending Data"
                                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-xs font-medium text-amber-400 transition-colors hover:bg-amber-500/20"
                            >
                                <Trash2 className="h-3.5 w-3.5" />
                                Erase Pending
                            </button>
                            <button
                                type="button"
                                onClick={() => openEraseFlow('Failed')}
                                title="Erase Failed Data"
                                className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/30 bg-red-500/10 px-2.5 py-1.5 text-xs font-medium text-red-400 transition-colors hover:bg-red-500/20"
                            >
                                <Trash2 className="h-3.5 w-3.5" />
                                Erase Failed
                            </button>
                            <div className="hidden h-5 w-px bg-white/10 sm:block" />
                            <button
                                type="button"
                                onClick={openClearAllFlow}
                                title="Clear All Orders & Linked Data"
                                className="inline-flex items-center gap-1.5 rounded-lg border border-red-600/40 bg-red-600/15 px-2.5 py-1.5 text-xs font-semibold text-red-300 transition-colors hover:bg-red-600/25"
                            >
                                <Trash2 className="h-3.5 w-3.5" />
                                Clear All Orders
                            </button>
                        </div>
                    </div>

                    <Reveal open={showAdvanced} gap={12}>
                        <div className="grid grid-cols-2 gap-2 border-t border-white/5 pt-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
                            <div>
                                <label
                                    htmlFor="order-index-customer"
                                    className={labelClasses}
                                >
                                    Customer
                                </label>
                                <input
                                    id="order-index-customer"
                                    aria-label="Customer"
                                    type="text"
                                    value={filterForm.customer}
                                    onChange={(e) =>
                                        setFilterForm((f) => ({
                                            ...f,
                                            customer: e.target.value,
                                        }))
                                    }
                                    placeholder="Name, email, phone"
                                    className={inputClasses}
                                />
                            </div>

                            <div>
                                <label
                                    htmlFor="order-index-transaction-id"
                                    className={labelClasses}
                                >
                                    Transaction ID
                                </label>
                                <input
                                    id="order-index-transaction-id"
                                    aria-label="Transaction ID"
                                    type="text"
                                    value={filterForm.transaction_id}
                                    onChange={(e) =>
                                        setFilterForm((f) => ({
                                            ...f,
                                            transaction_id: e.target.value,
                                        }))
                                    }
                                    placeholder="Transaction ID"
                                    className={inputClasses}
                                />
                            </div>

                            <div>
                                <label
                                    htmlFor="order-index-category"
                                    className={labelClasses}
                                >
                                    Category
                                </label>
                                <GlassSelect
                                    id="order-index-category"
                                    aria-label="Category"
                                    value={filterForm.category}
                                    onChange={(e) =>
                                        handleCategoryChange(e.target.value)
                                    }
                                    className={`${inputClasses} bg-[#0a1224]`}
                                >
                                    <option value="" className="bg-[#0a1224]">
                                        All Categories
                                    </option>
                                    {filterOptions.categories.map(
                                        (category) => (
                                            <option
                                                key={category.slug}
                                                value={category.slug}
                                                className="bg-[#0a1224]"
                                            >
                                                {category.label}
                                            </option>
                                        ),
                                    )}
                                </GlassSelect>
                            </div>

                            <div>
                                <label
                                    htmlFor="order-index-subcategory"
                                    className={labelClasses}
                                >
                                    Subcategory
                                </label>
                                <GlassSelect
                                    id="order-index-subcategory"
                                    aria-label="Subcategory"
                                    value={filterForm.subcategory_id}
                                    onChange={(e) =>
                                        setFilterForm((f) => ({
                                            ...f,
                                            subcategory_id: e.target.value,
                                        }))
                                    }
                                    className={`${inputClasses} bg-[#0a1224]`}
                                >
                                    <option value="" className="bg-[#0a1224]">
                                        All Subcategories
                                    </option>
                                    {filterForm.category
                                        ? filterOptions.subcategories
                                              .filter(
                                                  (sub) =>
                                                      sub.category_slug ===
                                                      filterForm.category,
                                              )
                                              .map((sub) => (
                                                  <option
                                                      key={sub.id}
                                                      value={sub.id}
                                                      className="bg-[#0a1224]"
                                                  >
                                                      {sub.name}
                                                  </option>
                                              ))
                                        : filterOptions.categories.map(
                                              (category) => (
                                                  <optgroup
                                                      key={category.slug}
                                                      label={category.label}
                                                      className="bg-[#0a1224]"
                                                  >
                                                      {filterOptions.subcategories
                                                          .filter(
                                                              (sub) =>
                                                                  sub.category_slug ===
                                                                  category.slug,
                                                          )
                                                          .map((sub) => (
                                                              <option
                                                                  key={sub.id}
                                                                  value={sub.id}
                                                                  className="bg-[#0a1224]"
                                                              >
                                                                  {sub.name}
                                                              </option>
                                                          ))}
                                                  </optgroup>
                                              ),
                                          )}
                                </GlassSelect>
                            </div>

                            <div>
                                <label
                                    htmlFor="order-index-amount-min"
                                    className={labelClasses}
                                >
                                    Amount Min
                                </label>
                                <input
                                    id="order-index-amount-min"
                                    aria-label="Amount Min"
                                    type="number"
                                    value={filterForm.amount_min}
                                    onChange={(e) =>
                                        setFilterForm((f) => ({
                                            ...f,
                                            amount_min: e.target.value,
                                        }))
                                    }
                                    placeholder="0"
                                    className={inputClasses}
                                />
                            </div>

                            <div>
                                <label
                                    htmlFor="order-index-amount-max"
                                    className={labelClasses}
                                >
                                    Amount Max
                                </label>
                                <input
                                    id="order-index-amount-max"
                                    aria-label="Amount Max"
                                    type="number"
                                    value={filterForm.amount_max}
                                    onChange={(e) =>
                                        setFilterForm((f) => ({
                                            ...f,
                                            amount_max: e.target.value,
                                        }))
                                    }
                                    placeholder="Any"
                                    className={inputClasses}
                                />
                            </div>
                        </div>
                    </Reveal>
                </form>
            </div>

            <p className="text-sm text-zinc-500">
                {orders.total} {orders.total === 1 ? 'order' : 'orders'} total
            </p>

            <div className="relative w-full overflow-x-auto rounded-xl border border-violet-500/15 bg-[#060c1a]/80 backdrop-blur-sm">
                <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-violet-500/40 to-transparent" />
                <table className="w-full" style={{ minWidth: '1050px' }}>
                    <thead>
                        <tr className="border-b border-violet-500/10 bg-violet-500/5">
                            {HEADERS.map((h) => (
                                <th
                                    key={h}
                                    className="px-5 py-3 text-left font-mono text-[10px] font-medium tracking-[0.18em] whitespace-nowrap text-violet-400/60 uppercase"
                                >
                                    {h}
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {orders.data.length === 0 ? (
                            <tr>
                                <td
                                    colSpan={HEADERS.length}
                                    className="px-6 py-12 text-center"
                                >
                                    <p className="text-sm text-zinc-500">
                                        No orders found
                                    </p>
                                </td>
                            </tr>
                        ) : (
                            orders.data.map((order) => (
                                <tr
                                    key={order.id}
                                    className="border-b border-white/4 transition-colors last:border-0 hover:bg-violet-500/5"
                                >
                                    {/* Order Number */}
                                    <td className="px-5 py-2.5 whitespace-nowrap">
                                        <span className="font-mono text-sm font-semibold text-violet-400">
                                            {order.order_number ?? '—'}
                                        </span>
                                    </td>

                                    {/* Customer */}
                                    <td className="px-5 py-2.5">
                                        <p className="font-medium text-white">
                                            {order.name ?? '—'}
                                        </p>
                                        <p className="mt-0.5 text-xs text-zinc-500">
                                            {order.email ?? ''}
                                        </p>
                                        {order.phone && (
                                            <p className="mt-0.5 text-xs text-zinc-600">
                                                {order.phone}
                                            </p>
                                        )}
                                    </td>

                                    {/* Amount */}
                                    <td className="px-5 py-2.5 whitespace-nowrap">
                                        <span className="font-semibold text-white">
                                            {order.currency}{' '}
                                            {order.amount != null
                                                ? Number(
                                                      order.amount,
                                                  ).toLocaleString()
                                                : '—'}
                                        </span>
                                    </td>

                                    {/* Category */}
                                    <td className="px-5 py-2.5 whitespace-nowrap">
                                        {order.category ? (
                                            <span className="font-mono text-xs text-cyan-400/80">
                                                {formatCategory(order.category)}
                                            </span>
                                        ) : (
                                            <span className="text-zinc-600">
                                                —
                                            </span>
                                        )}
                                    </td>

                                    {/* Subcategory */}
                                    <td className="px-5 py-2.5 whitespace-nowrap">
                                        {order.subcategory_name ? (
                                            <span className="text-sm text-zinc-300">
                                                {order.subcategory_name}
                                            </span>
                                        ) : (
                                            <span className="text-zinc-600">
                                                —
                                            </span>
                                        )}
                                    </td>

                                    {/* Payment Status */}
                                    <td className="px-5 py-2.5 whitespace-nowrap">
                                        <StatusBadge status={order.status} />
                                    </td>

                                    {/* Transaction ID */}
                                    <td className="px-5 py-2.5 whitespace-nowrap">
                                        <span className="font-mono text-sm text-zinc-300">
                                            {order.transaction_id ?? '—'}
                                        </span>
                                    </td>

                                    {/* Date */}
                                    <td className="px-5 py-2.5 text-sm whitespace-nowrap text-zinc-500">
                                        {formatDate(order.created_at)}
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>

            {hasPagination && (
                <div className="flex flex-wrap items-center justify-center gap-1 pt-2">
                    {orders.links.map((link, i) => {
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

            {/* Erase Confirmation Modal */}
            <CmsModal
                open={!!eraseTarget}
                onClose={closeEraseModal}
                label="Erase orders"
                className="max-w-md"
                z="z-50"
            >
                {eraseTarget && (
                    <>
                        <CmsDialogHead
                            tone="danger"
                            icon={AlertTriangle}
                            title={`Erase ${eraseTarget} Orders`}
                        >
                            This will permanently delete all{' '}
                            <span className="font-semibold text-white">
                                {eraseTarget}
                            </span>{' '}
                            orders and their linked transaction records. This
                            cannot be undone.
                        </CmsDialogHead>

                        <form onSubmit={submitErase} className="mt-5">
                            <CmsPasswordField
                                id="order-erase-password"
                                label="Mother admin password"
                                value={eraseForm.data.password}
                                onChange={(v) =>
                                    eraseForm.setData('password', v)
                                }
                                placeholder="Mother admin password"
                                error={eraseForm.errors.password}
                                shown={showPassword}
                                onToggle={() => setShowPassword((p) => !p)}
                            />

                            <CmsDialogActions>
                                <CancelAction
                                    label="Cancel"
                                    onClick={closeEraseModal}
                                />
                                <button
                                    type="submit"
                                    disabled={
                                        eraseForm.processing ||
                                        !eraseForm.data.password
                                    }
                                    className={DIALOG_DANGER_BUTTON}
                                >
                                    {eraseForm.processing ? (
                                        <>
                                            <Loader2 className="h-4 w-4 animate-spin" />
                                            Purging...
                                        </>
                                    ) : (
                                        `Erase ${eraseTarget} Orders`
                                    )}
                                </button>
                            </CmsDialogActions>
                        </form>
                    </>
                )}
            </CmsModal>

            {/* Clear All Confirmation Modal */}
            <CmsModal
                open={!!clearAllDisplayStep}
                onClose={closeClearAllModal}
                label="Clear all orders"
                className="max-w-md"
                z="z-50"
            >
                {clearAllDisplayStep === 'warning' && (
                    <>
                        <CmsDialogHead
                            tone="warning"
                            icon={AlertTriangle}
                            title="Clear All Orders"
                        >
                            This will permanently delete{' '}
                            <span className="font-semibold text-white">
                                every order
                            </span>
                            , along with all linked transactions and
                            tasks/workflows. This cannot be undone.
                        </CmsDialogHead>
                        <p className="mt-4 text-xs font-medium text-amber-600">
                            Requires double authentication to proceed
                        </p>
                        <CmsDialogActions>
                            <CancelAction
                                label="Cancel"
                                onClick={closeClearAllModal}
                            />
                            <button
                                type="button"
                                onClick={proceedToAdminPassword}
                                className={DIALOG_DANGER_BUTTON}
                            >
                                Proceed Anyway
                            </button>
                        </CmsDialogActions>
                    </>
                )}
                {clearAllDisplayStep === 'admin' && (
                    <>
                        <CmsDialogHead
                            tone="warning"
                            icon={AlertTriangle}
                            title="Verify Your Identity"
                        >
                            Step 1 of 2. Enter your own admin password to
                            continue.
                        </CmsDialogHead>
                        <form
                            onSubmit={proceedToMotherPassword}
                            className="mt-5"
                        >
                            <CmsPasswordField
                                id="clear-all-admin-password"
                                label="Your admin password"
                                value={clearAllForm.data.admin_password}
                                onChange={(v) =>
                                    clearAllForm.setData('admin_password', v)
                                }
                                placeholder="Your admin password"
                                error={clearAllForm.errors.admin_password}
                                shown={showAdminPassword}
                                onToggle={() => setShowAdminPassword((p) => !p)}
                            />
                            <CmsDialogActions>
                                <CancelAction
                                    label="Abort"
                                    onClick={closeClearAllModal}
                                />
                                <button
                                    type="submit"
                                    disabled={!clearAllForm.data.admin_password}
                                    className={DIALOG_DANGER_BUTTON}
                                >
                                    Continue
                                </button>
                            </CmsDialogActions>
                        </form>
                    </>
                )}
                {clearAllDisplayStep === 'mother' && (
                    <>
                        <CmsDialogHead
                            tone="danger"
                            icon={AlertTriangle}
                            title="Clear All Orders"
                        >
                            Step 2 of 2, the final one. Enter the mother admin
                            password to permanently wipe{' '}
                            <span className="font-semibold text-white">
                                all orders
                            </span>
                            , linked transactions, and tasks.
                        </CmsDialogHead>
                        <form onSubmit={submitClearAll} className="mt-5">
                            <CmsPasswordField
                                id="clear-all-mother-password"
                                label="Mother admin password"
                                value={clearAllForm.data.mother_password}
                                onChange={(v) =>
                                    clearAllForm.setData('mother_password', v)
                                }
                                placeholder="Mother admin password"
                                error={clearAllForm.errors.mother_password}
                                shown={showMotherPassword}
                                onToggle={() =>
                                    setShowMotherPassword((p) => !p)
                                }
                            />
                            <CmsDialogActions>
                                <CancelAction
                                    label="Abort"
                                    onClick={closeClearAllModal}
                                />
                                <button
                                    type="submit"
                                    disabled={
                                        clearAllForm.processing ||
                                        !clearAllForm.data.mother_password
                                    }
                                    className={DIALOG_DANGER_BUTTON}
                                >
                                    {clearAllForm.processing ? (
                                        <>
                                            <Loader2 className="h-4 w-4 animate-spin" />
                                            Purging...
                                        </>
                                    ) : (
                                        'Clear All Orders'
                                    )}
                                </button>
                            </CmsDialogActions>
                        </form>
                    </>
                )}
            </CmsModal>
        </div>
    );
}

OrderIndex.layout = (page: ReactNode) => (
    <AdminLayout title="Orders" fullWidth>
        {page}
    </AdminLayout>
);
