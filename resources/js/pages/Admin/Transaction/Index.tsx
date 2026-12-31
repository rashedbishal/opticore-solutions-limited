import type { FormEvent, ReactNode } from 'react';
import { Link, router, useForm } from '@inertiajs/react';
import {
    AlertTriangle,
    Download,
    Loader2,
    Radio,
    Search,
    SlidersHorizontal,
    Trash2,
    X,
} from 'lucide-react';
import { useState } from 'react';
import { downloadInvoice } from '@/actions/App/Http/Controllers/Admin/TransactionController';
import { QUIET_SMALL } from '@/cms-glass/buttons';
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

interface Transaction {
    id: number;
    name: string | null;
    email: string | null;
    phone: string | null;
    invoice_number: string | null;
    service_name: string | null;
    transaction_id: string;
    val_id: string | null;
    amount: string | null;
    currency: string | null;
    card_type: string | null;
    store_amount: string | null;
    card_no: string | null;
    bank_tran_id: string | null;
    status: string | null;
    tran_date: string | null;
    card_issuer: string | null;
    card_brand: string | null;
    card_issuer_country: string | null;
    currency_type: string | null;
    currency_rate: string | null;
    risk_level: string | null;
    risk_title: string | null;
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
    transaction_id?: string;
    customer?: string;
    invoice_number?: string;
    bank_tran_id?: string;
    card_no?: string;
    card_type?: string;
    card_issuer?: string;
    card_issuer_country?: string;
    currency_type?: string;
    risk_title?: string;
    amount_min?: string;
    amount_max?: string;
    store_amount_min?: string;
    store_amount_max?: string;
}

interface FilterOptions {
    cardTypes: string[];
    cardIssuers: string[];
    cardIssuerCountries: string[];
    currencyTypes: string[];
    riskTitles: string[];
}

interface Props {
    transactions: {
        data: Transaction[];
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

function Cell({
    value,
    mono = false,
}: {
    value: string | null | undefined;
    mono?: boolean;
}) {
    if (!value) {
        return <span className="text-zinc-600">—</span>;
    }

    return (
        <span
            className={
                mono
                    ? 'font-mono text-xs text-zinc-400'
                    : 'text-sm text-zinc-300'
            }
        >
            {value}
        </span>
    );
}

function StatusBadge({ status }: { status: string | null }) {
    return <StatusChip status={status} />;
}

const HEADERS = [
    'Transaction ID',
    'Customer',
    'Service',
    'Invoice',
    'Amount',
    'Status',
    'Card',
    'Bank Tran ID',
    'Store Amt',
    'Card No',
    'Tran Date',
    'Issuer',
    'Country',
    'Currency Type',
    'Currency Rate',
    'Risk',
    'Date',
];

const EMPTY_FILTERS: Required<Filters> = {
    status: '',
    date_from: '',
    date_to: '',
    search: '',
    transaction_id: '',
    customer: '',
    invoice_number: '',
    bank_tran_id: '',
    card_no: '',
    card_type: '',
    card_issuer: '',
    card_issuer_country: '',
    currency_type: '',
    risk_title: '',
    amount_min: '',
    amount_max: '',
    store_amount_min: '',
    store_amount_max: '',
};

export default function TransactionIndex({
    transactions,
    filters,
    filterOptions,
}: Props) {
    const echoReady = useEchoReady();

    const [filterForm, setFilterForm] = useState<Required<Filters>>({
        ...EMPTY_FILTERS,
        ...filters,
    });

    const [showAdvanced, setShowAdvanced] = useState(
        Boolean(
            filters.transaction_id ||
            filters.customer ||
            filters.invoice_number ||
            filters.bank_tran_id ||
            filters.card_no ||
            filters.card_type ||
            filters.card_issuer ||
            filters.card_issuer_country ||
            filters.currency_type ||
            filters.risk_title ||
            filters.amount_min ||
            filters.amount_max ||
            filters.store_amount_min ||
            filters.store_amount_max,
        ),
    );

    const [eraseTarget, setEraseTarget] = useState<ErasableStatus | null>(null);
    const [showPassword, setShowPassword] = useState(false);

    const eraseForm = useForm<{
        status: ErasableStatus | '';
        password: string;
        reason: string;
    }>({
        status: '',
        password: '',
        reason: '',
    });

    const hasPagination =
        transactions.links.filter((l) => l.url !== null).length > 2;
    const hasActiveFilters = Object.values(filters).some((value) =>
        Boolean(value),
    );

    function applyFilters(e: FormEvent) {
        e.preventDefault();

        const params = Object.fromEntries(
            Object.entries(filterForm).filter(([, value]) => value !== ''),
        );

        router.get(adminRoutes.transactions.index.url(), params, {
            preserveState: true,
            preserveScroll: true,
            replace: true,
        });
    }

    function resetFilters() {
        setFilterForm(EMPTY_FILTERS);

        router.get(
            adminRoutes.transactions.index.url(),
            {},
            {
                preserveState: true,
                preserveScroll: true,
                replace: true,
            },
        );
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

        eraseForm.delete(adminRoutes.transactions.erase.url(), {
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
        reason: string;
    }>({
        admin_password: '',
        mother_password: '',
        reason: '',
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

        clearAllForm.delete(adminRoutes.transactions.clearAll.url(), {
            preserveScroll: true,
            onSuccess: closeClearAllModal,
        });
    }

    return (
        <div className="space-y-6">
            {echoReady && (
                <RealtimeTableListener
                    channel="admin.transactions"
                    event="TransactionUpdated"
                    only={['transactions']}
                />
            )}
            <div className="flex items-center justify-between gap-4">
                <h1 className="text-2xl font-bold text-white">Transactions</h1>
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
                                htmlFor="transaction-index-status"
                                className={labelClasses}
                            >
                                Status
                            </label>
                            <GlassSelect
                                id="transaction-index-status"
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
                                htmlFor="transaction-index-from"
                                className={labelClasses}
                            >
                                From
                            </label>
                            <GlassDate
                                id="transaction-index-from"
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
                                htmlFor="transaction-index-to"
                                className={labelClasses}
                            >
                                To
                            </label>
                            <GlassDate
                                id="transaction-index-to"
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
                                htmlFor="transaction-index-search"
                                className={labelClasses}
                            >
                                Search
                            </label>
                            <div className="relative">
                                <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
                                <input
                                    id="transaction-index-search"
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
                                title="Clear All Transactions & Linked Data"
                                className="inline-flex items-center gap-1.5 rounded-lg border border-red-600/40 bg-red-600/15 px-2.5 py-1.5 text-xs font-semibold text-red-300 transition-colors hover:bg-red-600/25"
                            >
                                <Trash2 className="h-3.5 w-3.5" />
                                Clear All Transactions
                            </button>
                        </div>
                    </div>

                    <Reveal open={showAdvanced} gap={12}>
                        <div className="grid grid-cols-2 gap-2 border-t border-white/5 pt-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
                            <div>
                                <label
                                    htmlFor="transaction-index-transaction-id"
                                    className={labelClasses}
                                >
                                    Transaction ID
                                </label>
                                <input
                                    id="transaction-index-transaction-id"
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
                                    htmlFor="transaction-index-customer"
                                    className={labelClasses}
                                >
                                    Customer
                                </label>
                                <input
                                    id="transaction-index-customer"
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
                                    htmlFor="transaction-index-invoice"
                                    className={labelClasses}
                                >
                                    Invoice
                                </label>
                                <input
                                    id="transaction-index-invoice"
                                    aria-label="Invoice"
                                    type="text"
                                    value={filterForm.invoice_number}
                                    onChange={(e) =>
                                        setFilterForm((f) => ({
                                            ...f,
                                            invoice_number: e.target.value,
                                        }))
                                    }
                                    placeholder="Invoice number"
                                    className={inputClasses}
                                />
                            </div>

                            <div>
                                <label
                                    htmlFor="transaction-index-bank-tran-id"
                                    className={labelClasses}
                                >
                                    Bank Tran ID
                                </label>
                                <input
                                    id="transaction-index-bank-tran-id"
                                    aria-label="Bank Tran ID"
                                    type="text"
                                    value={filterForm.bank_tran_id}
                                    onChange={(e) =>
                                        setFilterForm((f) => ({
                                            ...f,
                                            bank_tran_id: e.target.value,
                                        }))
                                    }
                                    placeholder="Bank tran ID"
                                    className={inputClasses}
                                />
                            </div>

                            <div>
                                <label
                                    htmlFor="transaction-index-card-no"
                                    className={labelClasses}
                                >
                                    Card No
                                </label>
                                <input
                                    id="transaction-index-card-no"
                                    aria-label="Card No"
                                    type="text"
                                    value={filterForm.card_no}
                                    onChange={(e) =>
                                        setFilterForm((f) => ({
                                            ...f,
                                            card_no: e.target.value,
                                        }))
                                    }
                                    placeholder="Card number"
                                    className={inputClasses}
                                />
                            </div>

                            <div>
                                <label
                                    htmlFor="transaction-index-card-type"
                                    className={labelClasses}
                                >
                                    Card Type
                                </label>
                                <GlassSelect
                                    id="transaction-index-card-type"
                                    aria-label="Card Type"
                                    value={filterForm.card_type}
                                    onChange={(e) =>
                                        setFilterForm((f) => ({
                                            ...f,
                                            card_type: e.target.value,
                                        }))
                                    }
                                    className={`${inputClasses} bg-[#0a1224]`}
                                >
                                    <option value="" className="bg-[#0a1224]">
                                        All Card Types
                                    </option>
                                    {filterOptions.cardTypes.map((option) => (
                                        <option
                                            key={option}
                                            value={option}
                                            className="bg-[#0a1224]"
                                        >
                                            {option}
                                        </option>
                                    ))}
                                </GlassSelect>
                            </div>

                            <div>
                                <label
                                    htmlFor="transaction-index-issuer"
                                    className={labelClasses}
                                >
                                    Issuer
                                </label>
                                <GlassSelect
                                    id="transaction-index-issuer"
                                    aria-label="Issuer"
                                    value={filterForm.card_issuer}
                                    onChange={(e) =>
                                        setFilterForm((f) => ({
                                            ...f,
                                            card_issuer: e.target.value,
                                        }))
                                    }
                                    className={`${inputClasses} bg-[#0a1224]`}
                                >
                                    <option value="" className="bg-[#0a1224]">
                                        All Issuers
                                    </option>
                                    {filterOptions.cardIssuers.map((option) => (
                                        <option
                                            key={option}
                                            value={option}
                                            className="bg-[#0a1224]"
                                        >
                                            {option}
                                        </option>
                                    ))}
                                </GlassSelect>
                            </div>

                            <div>
                                <label
                                    htmlFor="transaction-index-country"
                                    className={labelClasses}
                                >
                                    Country
                                </label>
                                <GlassSelect
                                    id="transaction-index-country"
                                    aria-label="Country"
                                    value={filterForm.card_issuer_country}
                                    onChange={(e) =>
                                        setFilterForm((f) => ({
                                            ...f,
                                            card_issuer_country: e.target.value,
                                        }))
                                    }
                                    className={`${inputClasses} bg-[#0a1224]`}
                                >
                                    <option value="" className="bg-[#0a1224]">
                                        All Countries
                                    </option>
                                    {filterOptions.cardIssuerCountries.map(
                                        (option) => (
                                            <option
                                                key={option}
                                                value={option}
                                                className="bg-[#0a1224]"
                                            >
                                                {option}
                                            </option>
                                        ),
                                    )}
                                </GlassSelect>
                            </div>

                            <div>
                                <label
                                    htmlFor="transaction-index-currency-type"
                                    className={labelClasses}
                                >
                                    Currency Type
                                </label>
                                <GlassSelect
                                    id="transaction-index-currency-type"
                                    aria-label="Currency Type"
                                    value={filterForm.currency_type}
                                    onChange={(e) =>
                                        setFilterForm((f) => ({
                                            ...f,
                                            currency_type: e.target.value,
                                        }))
                                    }
                                    className={`${inputClasses} bg-[#0a1224]`}
                                >
                                    <option value="" className="bg-[#0a1224]">
                                        All Currency Types
                                    </option>
                                    {filterOptions.currencyTypes.map(
                                        (option) => (
                                            <option
                                                key={option}
                                                value={option}
                                                className="bg-[#0a1224]"
                                            >
                                                {option}
                                            </option>
                                        ),
                                    )}
                                </GlassSelect>
                            </div>

                            <div>
                                <label
                                    htmlFor="transaction-index-risk"
                                    className={labelClasses}
                                >
                                    Risk
                                </label>
                                <GlassSelect
                                    id="transaction-index-risk"
                                    aria-label="Risk"
                                    value={filterForm.risk_title}
                                    onChange={(e) =>
                                        setFilterForm((f) => ({
                                            ...f,
                                            risk_title: e.target.value,
                                        }))
                                    }
                                    className={`${inputClasses} bg-[#0a1224]`}
                                >
                                    <option value="" className="bg-[#0a1224]">
                                        All Risk Levels
                                    </option>
                                    {filterOptions.riskTitles.map((option) => (
                                        <option
                                            key={option}
                                            value={option}
                                            className="bg-[#0a1224]"
                                        >
                                            {option}
                                        </option>
                                    ))}
                                </GlassSelect>
                            </div>

                            <div>
                                <label
                                    htmlFor="transaction-index-amount-min"
                                    className={labelClasses}
                                >
                                    Amount Min
                                </label>
                                <input
                                    id="transaction-index-amount-min"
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
                                    htmlFor="transaction-index-amount-max"
                                    className={labelClasses}
                                >
                                    Amount Max
                                </label>
                                <input
                                    id="transaction-index-amount-max"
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

                            <div>
                                <label
                                    htmlFor="transaction-index-store-amt-min"
                                    className={labelClasses}
                                >
                                    Store Amt Min
                                </label>
                                <input
                                    id="transaction-index-store-amt-min"
                                    aria-label="Store Amt Min"
                                    type="number"
                                    value={filterForm.store_amount_min}
                                    onChange={(e) =>
                                        setFilterForm((f) => ({
                                            ...f,
                                            store_amount_min: e.target.value,
                                        }))
                                    }
                                    placeholder="0"
                                    className={inputClasses}
                                />
                            </div>

                            <div>
                                <label
                                    htmlFor="transaction-index-store-amt-max"
                                    className={labelClasses}
                                >
                                    Store Amt Max
                                </label>
                                <input
                                    id="transaction-index-store-amt-max"
                                    aria-label="Store Amt Max"
                                    type="number"
                                    value={filterForm.store_amount_max}
                                    onChange={(e) =>
                                        setFilterForm((f) => ({
                                            ...f,
                                            store_amount_max: e.target.value,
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
                {transactions.total}{' '}
                {transactions.total === 1 ? 'transaction' : 'transactions'}{' '}
                total
            </p>

            <div className="relative w-full overflow-x-auto rounded-xl border border-violet-500/15 bg-[#060c1a]/80 backdrop-blur-sm">
                <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-violet-500/40 to-transparent" />
                <table className="cms-transactions-table w-full">
                    <thead>
                        <tr className="border-b border-violet-500/10 bg-violet-500/5">
                            {HEADERS.map((h) => (
                                <th
                                    key={h}
                                    className="px-6 py-3 text-left font-mono text-[10px] font-medium tracking-[0.18em] whitespace-nowrap text-violet-400/60 uppercase"
                                >
                                    {h}
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {transactions.data.length === 0 ? (
                            <tr>
                                <td
                                    colSpan={HEADERS.length}
                                    className="px-6 py-12 text-center"
                                >
                                    <p className="text-sm text-zinc-500">
                                        No transactions found
                                    </p>
                                </td>
                            </tr>
                        ) : (
                            transactions.data.map((tx) => (
                                <tr
                                    key={tx.id}
                                    className="border-b border-white/4 transition-colors last:border-0 hover:bg-violet-500/5"
                                >
                                    {/* Transaction ID — first, larger font */}
                                    <td className="px-6 py-2.5 whitespace-nowrap">
                                        <span className="font-mono text-sm font-semibold text-cyan-400">
                                            {tx.transaction_id}
                                        </span>
                                    </td>

                                    {/* Customer */}
                                    <td className="px-6 py-2.5 whitespace-nowrap">
                                        <p className="font-medium text-white">
                                            {tx.name ?? '—'}
                                        </p>
                                        <p className="mt-0.5 text-xs text-zinc-500">
                                            {tx.email ?? ''}
                                        </p>
                                    </td>

                                    {/* Service bought (a sub category's service, e.g. "Logo — Advanced") */}
                                    <td className="px-6 py-2.5 whitespace-nowrap">
                                        {tx.service_name ? (
                                            <span className="text-sm text-zinc-300">
                                                {tx.service_name}
                                            </span>
                                        ) : (
                                            <span className="text-zinc-600">
                                                —
                                            </span>
                                        )}
                                    </td>

                                    {/* Invoice — download link */}
                                    <td className="px-6 py-2.5 whitespace-nowrap">
                                        {tx.invoice_number ? (
                                            <a
                                                href={downloadInvoice.url(
                                                    tx.id,
                                                )}
                                                className={QUIET_SMALL}
                                                title="Download invoice PDF"
                                            >
                                                <Download className="h-3.5 w-3.5 shrink-0" />
                                                {tx.invoice_number}
                                            </a>
                                        ) : (
                                            <span className="text-zinc-600">
                                                —
                                            </span>
                                        )}
                                    </td>

                                    {/* Amount */}
                                    <td className="px-6 py-2.5 whitespace-nowrap">
                                        {tx.amount != null ? (
                                            <span className="font-semibold text-white">
                                                {tx.currency}{' '}
                                                {Number(
                                                    tx.amount,
                                                ).toLocaleString()}
                                            </span>
                                        ) : (
                                            <span className="text-zinc-600">
                                                —
                                            </span>
                                        )}
                                    </td>

                                    {/* Status */}
                                    <td className="px-6 py-2.5 whitespace-nowrap">
                                        <StatusBadge status={tx.status} />
                                    </td>

                                    {/* Card type / brand */}
                                    <td className="px-6 py-2.5 whitespace-nowrap">
                                        <p className="text-sm text-zinc-300">
                                            {tx.card_type ?? '—'}
                                        </p>
                                        {tx.card_brand && (
                                            <p className="mt-0.5 text-xs text-zinc-500">
                                                {tx.card_brand}
                                            </p>
                                        )}
                                    </td>

                                    {/* Bank Tran ID */}
                                    <td className="px-6 py-2.5 whitespace-nowrap">
                                        <Cell value={tx.bank_tran_id} mono />
                                    </td>

                                    {/* Store Amount */}
                                    <td className="px-6 py-2.5 whitespace-nowrap">
                                        {tx.store_amount != null ? (
                                            <span className="text-sm text-zinc-400">
                                                {Number(
                                                    tx.store_amount,
                                                ).toLocaleString()}
                                            </span>
                                        ) : (
                                            <span className="text-zinc-600">
                                                —
                                            </span>
                                        )}
                                    </td>

                                    {/* Card No */}
                                    <td className="px-6 py-2.5 whitespace-nowrap">
                                        <Cell value={tx.card_no} mono />
                                    </td>

                                    {/* Tran Date */}
                                    <td className="px-6 py-2.5 whitespace-nowrap">
                                        <Cell value={tx.tran_date} />
                                    </td>

                                    {/* Issuer */}
                                    <td className="px-6 py-2.5 whitespace-nowrap">
                                        <Cell value={tx.card_issuer} />
                                    </td>

                                    {/* Country */}
                                    <td className="px-6 py-2.5 whitespace-nowrap">
                                        <Cell value={tx.card_issuer_country} />
                                    </td>

                                    {/* Currency Type */}
                                    <td className="px-6 py-2.5 whitespace-nowrap">
                                        <Cell value={tx.currency_type} mono />
                                    </td>

                                    {/* Currency Rate */}
                                    <td className="px-6 py-2.5 whitespace-nowrap">
                                        <Cell value={tx.currency_rate} mono />
                                    </td>

                                    {/* Risk */}
                                    <td className="px-6 py-2.5 whitespace-nowrap">
                                        {tx.risk_level ? (
                                            <div>
                                                <p className="text-sm text-zinc-300">
                                                    {tx.risk_level}
                                                </p>
                                                {tx.risk_title && (
                                                    <p className="mt-0.5 text-xs text-zinc-500">
                                                        {tx.risk_title}
                                                    </p>
                                                )}
                                            </div>
                                        ) : (
                                            <span className="text-zinc-600">
                                                —
                                            </span>
                                        )}
                                    </td>

                                    {/* Date */}
                                    <td className="px-6 py-2.5 text-sm whitespace-nowrap text-zinc-500">
                                        {formatDate(tx.created_at)}
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>

            {hasPagination && (
                <div className="flex flex-wrap items-center justify-center gap-1 pt-2">
                    {transactions.links.map((link, i) => {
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
                label="Erase transactions"
                className="max-w-md"
                z="z-50"
            >
                {eraseTarget && (
                    <>
                        <CmsDialogHead
                            tone="danger"
                            icon={AlertTriangle}
                            title={`Erase ${eraseTarget} Transactions`}
                        >
                            This will permanently delete all{' '}
                            <span className="font-semibold text-white">
                                {eraseTarget}
                            </span>{' '}
                            transactions and their linked order records. This
                            cannot be undone.
                        </CmsDialogHead>

                        <form onSubmit={submitErase} className="mt-5">
                            <label
                                htmlFor="transaction-erase-reason"
                                className="mb-1 block text-xs font-bold"
                            >
                                Why are you erasing them? (kept in the change
                                history)
                            </label>
                            <input
                                id="transaction-erase-reason"
                                type="text"
                                maxLength={255}
                                value={eraseForm.data.reason}
                                onChange={(e) =>
                                    eraseForm.setData('reason', e.target.value)
                                }
                                className="mb-4 block w-full text-sm"
                            />
                            {eraseForm.errors.reason && (
                                <p className="mb-3 text-xs text-red-400">
                                    {eraseForm.errors.reason}
                                </p>
                            )}
                            <CmsPasswordField
                                id="transaction-erase-password"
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
                                        !eraseForm.data.password ||
                                        !eraseForm.data.reason.trim()
                                    }
                                    className={DIALOG_DANGER_BUTTON}
                                >
                                    {eraseForm.processing ? (
                                        <>
                                            <Loader2 className="h-4 w-4 animate-spin" />
                                            Purging...
                                        </>
                                    ) : (
                                        `Erase ${eraseTarget} Transactions`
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
                label="Clear all transactions"
                className="max-w-md"
                z="z-50"
            >
                {clearAllDisplayStep === 'warning' && (
                    <>
                        <CmsDialogHead
                            tone="warning"
                            icon={AlertTriangle}
                            title="Clear All Transactions"
                        >
                            This will permanently delete{' '}
                            <span className="font-semibold text-white">
                                every transaction
                            </span>
                            , along with all linked orders and tasks/workflows.
                            This cannot be undone.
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
                            title="Clear All Transactions"
                        >
                            Step 2 of 2, the final one. Enter the mother admin
                            password to permanently wipe{' '}
                            <span className="font-semibold text-white">
                                all transactions
                            </span>
                            , linked orders, and tasks.
                        </CmsDialogHead>
                        <form onSubmit={submitClearAll} className="mt-5">
                            <label
                                htmlFor="clear-all-reason"
                                className="mb-1 block text-xs font-bold"
                            >
                                Why are you clearing everything? (kept in the
                                change history)
                            </label>
                            <input
                                id="clear-all-reason"
                                type="text"
                                maxLength={255}
                                value={clearAllForm.data.reason}
                                onChange={(e) =>
                                    clearAllForm.setData(
                                        'reason',
                                        e.target.value,
                                    )
                                }
                                className="mb-4 block w-full text-sm"
                            />
                            {clearAllForm.errors.reason && (
                                <p className="mb-3 text-xs text-red-400">
                                    {clearAllForm.errors.reason}
                                </p>
                            )}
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
                                        !clearAllForm.data.mother_password ||
                                        !clearAllForm.data.reason.trim()
                                    }
                                    className={DIALOG_DANGER_BUTTON}
                                >
                                    {clearAllForm.processing ? (
                                        <>
                                            <Loader2 className="h-4 w-4 animate-spin" />
                                            Purging...
                                        </>
                                    ) : (
                                        'Clear All Transactions'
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

TransactionIndex.layout = (page: ReactNode) => (
    <AdminLayout title="Transactions" fullWidth>
        {page}
    </AdminLayout>
);
