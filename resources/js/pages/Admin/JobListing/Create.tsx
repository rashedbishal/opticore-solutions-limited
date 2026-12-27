import type { FormEventHandler, ReactNode } from 'react';
import { useForm } from '@inertiajs/react';

import { useState } from 'react';
import { CmsErrorDialog } from '@/components/Admin/CmsErrorDialog';
import { CancelAction, SaveAction } from '@/components/Admin/RowActions';
import AdminLayout from '@/components/Layout/AdminLayout';
import adminRoutes from '@/routes/admin';

const INPUT =
    'block w-full rounded-lg border border-white/8 bg-white/4 px-4 py-2.5 text-sm text-white placeholder-white/20 transition-all outline-none focus:border-violet-500/50 focus:bg-violet-500/5';
const LABEL =
    'mb-1.5 block font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/70 uppercase';

interface JobListingData {
    id: number;
    title: string;
    location: string;
    type: string;
    description: string;
    sort_order: number;
    is_active: boolean;
}

interface Props {
    jobListing: JobListingData;
}

export function JobListingForm({
    jobListing,
    onDone,
}: Partial<Props> & { onDone?: () => void }) {
    const isEditing = Boolean(jobListing);
    const [errorMessages, setErrorMessages] = useState<string[]>([]);
    const { data, setData, post, processing } = useForm({
        ...(isEditing ? { _method: 'PUT' } : {}),
        title: jobListing?.title ?? '',
        location: jobListing?.location ?? 'Remote',
        type: jobListing?.type ?? 'Full Time',
        description: jobListing?.description ?? '',
        sort_order: jobListing?.sort_order ?? 0,
        is_active: jobListing?.is_active ?? true,
    });

    const submit: FormEventHandler = (e) => {
        e.preventDefault();

        post(
            isEditing
                ? adminRoutes.jobListings.update.url(jobListing!.id)
                : adminRoutes.jobListings.store.url(),
            {
                preserveScroll: true,
                onSuccess: () => onDone?.(),
                onError: (errs) =>
                    setErrorMessages(
                        Object.values(errs).filter(Boolean) as string[],
                    ),
            },
        );
    };

    return (
        <>
            <CmsErrorDialog
                messages={errorMessages}
                onClose={() => setErrorMessages([])}
            />
            <form
                onSubmit={submit}
                className={onDone ? 'space-y-6' : 'mx-auto max-w-3xl space-y-6'}
            >
                {!onDone && (
                    <h1 className="text-2xl font-bold text-white">
                        {jobListing ? 'Edit Job Listing' : 'Add Job Listing'}
                    </h1>
                )}

                <div
                    className={
                        onDone
                            ? ''
                            : 'relative overflow-hidden rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-8 backdrop-blur-sm'
                    }
                >
                    <div className="grid gap-6">
                        <div>
                            <label className={LABEL}>Title</label>
                            <input
                                aria-label="Title"
                                type="text"
                                value={data.title}
                                onChange={(e) =>
                                    setData('title', e.target.value)
                                }
                                placeholder="e.g. Web Developer"
                                className={INPUT}
                            />
                        </div>
                        <div className="grid gap-6 sm:grid-cols-2">
                            <div>
                                <label className={LABEL}>Location</label>
                                <input
                                    aria-label="Location"
                                    type="text"
                                    value={data.location}
                                    onChange={(e) =>
                                        setData('location', e.target.value)
                                    }
                                    placeholder="e.g. Remote"
                                    className={INPUT}
                                />
                            </div>
                            <div>
                                <label className={LABEL}>Type</label>
                                <input
                                    aria-label="Type"
                                    type="text"
                                    value={data.type}
                                    onChange={(e) =>
                                        setData('type', e.target.value)
                                    }
                                    placeholder="e.g. Full Time"
                                    className={INPUT}
                                />
                            </div>
                        </div>
                        <div>
                            <label className={LABEL}>Description</label>
                            <textarea
                                aria-label="Description"
                                value={data.description}
                                onChange={(e) =>
                                    setData('description', e.target.value)
                                }
                                rows={6}
                                placeholder="Describe the role applicants will see on the Career page."
                                className={INPUT}
                            />
                        </div>
                        <div className="grid gap-6 sm:grid-cols-2">
                            <div>
                                <label className={LABEL}>Sort Order</label>
                                <input
                                    aria-label="Sort Order"
                                    type="number"
                                    min={0}
                                    value={data.sort_order}
                                    onChange={(e) =>
                                        setData(
                                            'sort_order',
                                            Number(e.target.value),
                                        )
                                    }
                                    className={INPUT}
                                />
                            </div>
                            <div className="flex items-center gap-3 self-end pb-2">
                                <input
                                    id="is_active"
                                    type="checkbox"
                                    checked={data.is_active}
                                    onChange={(e) =>
                                        setData('is_active', e.target.checked)
                                    }
                                    className="h-4 w-4 rounded border-white/20 bg-white/5 accent-violet-500"
                                />
                                <label
                                    htmlFor="is_active"
                                    className="text-sm text-zinc-300"
                                >
                                    Active (visible on Career page)
                                </label>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-3">
                    {onDone ? (
                        <CancelAction onClick={onDone} label="Cancel" />
                    ) : (
                        <CancelAction
                            href={adminRoutes.jobListings.index.url()}
                            label="Cancel"
                        />
                    )}
                    <SaveAction
                        label={
                            isEditing
                                ? 'Update Job Listing'
                                : 'Save Job Listing'
                        }
                        disabled={processing}
                        processing={processing}
                    />
                </div>
            </form>
        </>
    );
}

export default function JobListingCreate() {
    return <JobListingForm />;
}

JobListingCreate.layout = (page: ReactNode) => (
    <AdminLayout title="Add Job Listing">{page}</AdminLayout>
);
