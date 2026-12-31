import type { ReactNode } from 'react';
import { Link, useForm, router } from '@inertiajs/react';
import {
    AlertTriangle,
    Trash2,
    Edit,
    X,
    Check,
    Undo2,
    Upload,
    Image as ImageIcon,
    Loader2,
} from 'lucide-react';
import React, { useEffect, useState, useRef } from 'react';
import { CmsDeleteDialog } from '@/components/Admin/CmsDeleteDialog';
import { CmsErrorDialog } from '@/components/Admin/CmsErrorDialog';
import CmsModal from '@/components/Admin/CmsModal';
import ExpandingSearch from '@/components/Admin/ExpandingSearch';
import NoMatch from '@/components/Admin/NoMatch';
import { AddAction } from '@/components/Admin/RowActions';
import AdminLayout from '@/components/Layout/AdminLayout';
import adminRoutes from '@/routes/admin';

interface Brand {
    id: number;
    name: string;
    logo_path: string | null;
    logo_status: 'processing' | 'failed' | null;
    logo_error: string | null;
    created_at: string;
    updated_at: string;
}

interface PaginationLink {
    url: string | null;
    label: string;
    active: boolean;
}

interface Props {
    search?: string;
    brands: {
        data: Brand[];
        links: PaginationLink[];
    };
}

function decodePaginationLabel(label: string): string {
    return label.replace(/&laquo;/g, '«').replace(/&raquo;/g, '»');
}

export default function BrandIndex({ brands, search = '' }: Props) {
    // (changes when the empty result's "Clear search" is used, so the search box starts again empty)
    const [searchBox, setSearchBox] = useState(0);
    const clearSearch = () => {
        setSearchBox((n) => n + 1);
        router.get(
            adminRoutes.brands.index.url(),
            {},
            { preserveScroll: true, replace: true },
        );
    };
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingBrand, setEditingBrand] = useState<Brand | null>(null);
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [errorMessages, setErrorMessages] = useState<string[]>([]);

    // while a logo is being converted, look again every few seconds
    const converting = brands.data.some((b) => b.logo_status === 'processing');

    useEffect(() => {
        if (!converting) {
            return;
        }

        const timer = setInterval(
            () => router.reload({ only: ['brands'] }),
            3000,
        );

        return () => clearInterval(timer);
    }, [converting]);
    const [deleteTarget, setDeleteTarget] = useState<(() => void) | null>(null);
    const [deleteName, setDeleteName] = useState('');
    const requestDelete = (action: () => void, name = '') => {
        setDeleteName(name);
        setDeleteTarget(() => action);
    };
    const confirmDelete = () => {
        deleteTarget?.();
        setDeleteTarget(null);
    };
    const cancelDelete = () => setDeleteTarget(null);

    const { data, setData, post, processing, reset, clearErrors, transform } =
        useForm<{
            name: string;
            logo: File | null;
        }>({
            name: '',
            logo: null,
        });

    const openCreateModal = () => {
        clearErrors();
        reset();
        setEditingBrand(null);
        setPreviewUrl(null);
        setIsModalOpen(true);
    };

    const openEditModal = (brand: Brand) => {
        clearErrors();
        setEditingBrand(brand);
        setData({
            name: brand.name,
            logo: null,
        });
        setPreviewUrl(brand.logo_path);
        setIsModalOpen(true);
    };

    const closeModal = () => {
        setIsModalOpen(false);
        reset();
        clearErrors();
        setPreviewUrl(null);
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];

        if (file && file.size > 20 * 1024 * 1024) {
            setErrorMessages([
                `The picture is too large (${(file.size / 1024 / 1024).toFixed(1)} MB). The maximum is 20 MB.`,
            ]);
            e.target.value = '';

            return;
        }

        if (file) {
            setData('logo', file);
            const reader = new FileReader();
            reader.onloadend = () => {
                setPreviewUrl(reader.result as string);
            };
            reader.readAsDataURL(file);
        }
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();

        // added at send time: setData would only reach the request after this one
        transform((form) =>
            editingBrand ? { ...form, _method: 'PUT' } : form,
        );

        if (editingBrand) {
            post(`/admin/brands/${editingBrand.id}`, {
                onSuccess: () => closeModal(),
                onError: (errs) =>
                    setErrorMessages(
                        Object.values(errs).filter(Boolean) as string[],
                    ),
            });
        } else {
            post(`/admin/brands`, {
                onSuccess: () => closeModal(),
                onError: (errs) =>
                    setErrorMessages(
                        Object.values(errs).filter(Boolean) as string[],
                    ),
            });
        }
    };

    const handleDelete = (id: number) => {
        requestDelete(
            () => {
                router.delete(`/admin/brands/${id}`);
            },
            brands.data.find((item) => item.id === id)?.name,
        );
    };

    const hasPagination = brands.links.filter((l) => l.url !== null).length > 2;

    return (
        <div className="relative space-y-6">
            <CmsErrorDialog
                messages={errorMessages}
                onClose={() => setErrorMessages([])}
            />
            <CmsDeleteDialog
                open={deleteTarget !== null}
                name={deleteName}
                onConfirm={confirmDelete}
                onCancel={cancelDelete}
            />
            <div className="flex items-center justify-between">
                <h1 className="text-2xl font-bold text-white">Brands</h1>
                <div className="flex items-center gap-2">
                    <ExpandingSearch
                        key={searchBox}
                        url={adminRoutes.brands.index.url()}
                        value={search}
                        label="Search brands"
                        placeholder="Search by brand name"
                    />
                    <AddAction label="Add Brand" onClick={openCreateModal} />
                </div>
            </div>

            <div className="relative overflow-x-auto rounded-xl border border-violet-500/15 bg-[#060c1a]/80 backdrop-blur-sm">
                <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-violet-500/40 to-transparent" />
                <table className="min-w-full">
                    <thead>
                        <tr className="border-b border-violet-500/10 bg-violet-500/5">
                            <th className="px-6 py-3 text-left font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/60 uppercase">
                                Logo
                            </th>
                            <th className="px-6 py-3 text-left font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/60 uppercase">
                                Brand Name
                            </th>
                            <th className="px-6 py-3 text-left font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/60 uppercase">
                                Created At
                            </th>
                            <th className="px-6 py-3 text-right font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/60 uppercase">
                                Actions
                            </th>
                        </tr>
                    </thead>
                    <tbody>
                        {brands.data.length === 0 ? (
                            <tr>
                                <td
                                    colSpan={4}
                                    className="px-6 py-16 text-center"
                                >
                                    {search !== '' ? (
                                        <NoMatch
                                            search={search}
                                            what="brands"
                                            onClear={clearSearch}
                                        />
                                    ) : (
                                        <p className="text-sm text-zinc-500">
                                            No records found
                                        </p>
                                    )}
                                </td>
                            </tr>
                        ) : (
                            brands.data.map((brand) => (
                                <tr
                                    key={brand.id}
                                    className="border-b border-white/4 transition-colors last:border-0 hover:bg-violet-500/5"
                                >
                                    <td className="px-6 py-4 whitespace-nowrap">
                                        <div className="flex items-center gap-3">
                                            {brand.logo_path ? (
                                                <div className="h-8 w-8 overflow-hidden rounded-lg border border-white/10 bg-black/40 p-1">
                                                    <img
                                                        src={brand.logo_path}
                                                        alt={brand.name}
                                                        loading="lazy"
                                                        decoding="async"
                                                        className="h-full w-full object-contain"
                                                    />
                                                </div>
                                            ) : (
                                                <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/5 bg-zinc-800/50 text-zinc-600">
                                                    <ImageIcon className="h-4 w-4" />
                                                </div>
                                            )}
                                            {brand.logo_status ===
                                                'processing' && (
                                                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 font-mono text-[10px] tracking-wide text-amber-400 uppercase">
                                                    <Loader2 className="h-3 w-3 animate-spin" />{' '}
                                                    Processing
                                                </span>
                                            )}
                                            {brand.logo_status === 'failed' && (
                                                <span
                                                    title={
                                                        brand.logo_error ??
                                                        'The logo could not be converted.'
                                                    }
                                                    className="inline-flex items-center gap-1.5 rounded-full border border-red-500/30 bg-red-500/10 px-2.5 py-1 font-mono text-[10px] tracking-wide text-red-400 uppercase"
                                                >
                                                    <AlertTriangle className="h-3 w-3" />{' '}
                                                    Failed
                                                    {brand.logo_error
                                                        ? `: ${brand.logo_error}`
                                                        : ''}
                                                </span>
                                            )}
                                        </div>
                                    </td>
                                    <td className="px-6 py-4 text-sm font-medium whitespace-nowrap text-white">
                                        {brand.name}
                                    </td>
                                    <td className="px-6 py-4 text-sm whitespace-nowrap text-zinc-400">
                                        {new Date(
                                            brand.created_at,
                                        ).toLocaleDateString()}
                                    </td>
                                    <td className="px-6 py-3 text-right whitespace-nowrap">
                                        <div className="inline-flex items-center gap-2">
                                            <button
                                                type="button"
                                                data-icon
                                                aria-label={`Edit ${brand.name}`}
                                                title="Edit"
                                                onClick={() =>
                                                    openEditModal(brand)
                                                }
                                                className="inline-flex h-9 w-9 items-center justify-center text-cyan-700"
                                            >
                                                <Edit className="h-4 w-4" />
                                            </button>
                                            <button
                                                type="button"
                                                data-icon
                                                aria-label={`Delete ${brand.name}`}
                                                title="Delete"
                                                onClick={() =>
                                                    handleDelete(brand.id)
                                                }
                                                data-tone="danger"
                                                className="inline-flex h-9 w-9 items-center justify-center"
                                            >
                                                <Trash2 className="h-4 w-4" />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>

            {hasPagination && (
                <div className="flex flex-wrap items-center justify-center gap-1 pt-2">
                    {brands.links.map((link, i) => {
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

            {/* Modal: the screen lock's own way in and out */}
            <CmsModal
                open={isModalOpen}
                onClose={closeModal}
                label={editingBrand ? 'Edit brand' : 'Add brand'}
            >
                <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-violet-500/40 to-transparent" />
                <div className="mb-6 flex items-center justify-between">
                    <h2 className="text-xl font-bold text-white">
                        {editingBrand ? 'Edit Brand' : 'Add Brand'}
                    </h2>
                    <button
                        type="button"
                        data-icon
                        aria-label="Close"
                        title="Close"
                        onClick={closeModal}
                        className="inline-flex h-9 w-9 shrink-0 items-center justify-center text-zinc-400"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="space-y-6">
                    <div className="space-y-4">
                        <div>
                            <label
                                htmlFor="name"
                                className="mb-1.5 block font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/70 uppercase"
                            >
                                Brand Name
                            </label>
                            <input
                                type="text"
                                id="name"
                                value={data.name}
                                onChange={(e) =>
                                    setData('name', e.target.value)
                                }
                                className="block w-full text-sm"
                                placeholder="e.g. Velocity Commerce"
                                autoComplete="off"
                            />
                        </div>

                        <div>
                            <label
                                htmlFor="brand-index-brand-logo"
                                className="mb-1.5 block font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/70 uppercase"
                            >
                                Brand Logo
                            </label>
                            <div
                                onClick={() => fileInputRef.current?.click()}
                                className="group relative flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-white/10 bg-white/2 p-8 transition-colors hover:border-violet-500/50 hover:bg-violet-500/5"
                            >
                                <input
                                    id="brand-index-brand-logo"
                                    type="file"
                                    ref={fileInputRef}
                                    className="hidden"
                                    accept="image/*"
                                    onChange={handleFileChange}
                                />

                                {previewUrl ? (
                                    <div className="relative aspect-square w-32 overflow-hidden rounded-lg bg-black/40 p-2">
                                        <img
                                            src={previewUrl}
                                            alt="Preview"
                                            decoding="async"
                                            className="h-full w-full object-contain"
                                        />
                                        <div className="absolute inset-0 flex items-center justify-center bg-black/60 opacity-0 transition-opacity group-hover:opacity-100">
                                            <Upload className="h-6 w-6 text-white" />
                                        </div>
                                    </div>
                                ) : (
                                    <div className="flex flex-col items-center text-center">
                                        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-white/5 text-zinc-400 group-hover:text-violet-400">
                                            <Upload className="h-6 w-6" />
                                        </div>
                                        <p className="text-sm font-medium text-zinc-300">
                                            Click to upload logo
                                        </p>
                                        <p className="mt-1 text-xs text-zinc-500">
                                            Any picture format, SVG too (max.
                                            20MB). It is converted in the
                                            background.
                                        </p>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Cancel and Save: icon-only round glass buttons, Save tinted as the primary action */}
                    <div className="flex justify-end gap-3 border-t border-violet-500/10 pt-4">
                        <button
                            type="button"
                            data-icon
                            aria-label="Cancel"
                            title="Cancel"
                            onClick={closeModal}
                            className="inline-flex h-11 w-11 items-center justify-center text-zinc-300"
                        >
                            <Undo2 className="h-5 w-5" />
                        </button>
                        <button
                            type="submit"
                            data-icon
                            aria-label="Save brand"
                            title="Save brand"
                            disabled={processing}
                            className="inline-flex h-11 w-11 items-center justify-center bg-gradient-to-br from-violet-600 to-cyan-500 text-white disabled:opacity-50"
                        >
                            {processing ? (
                                <Loader2 className="h-5 w-5 animate-spin" />
                            ) : (
                                <Check className="h-5 w-5" />
                            )}
                        </button>
                    </div>
                </form>
            </CmsModal>
        </div>
    );
}

BrandIndex.layout = (page: ReactNode) => (
    <AdminLayout title="Manage Brands">{page}</AdminLayout>
);
