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

interface FaqData {
    /** When the record was last saved: the save is refused if someone else changed it since. */
    version?: number;
    id: number;
    question: string;
    answer: string;
    sort_order: number;
    is_active: boolean;
}

interface Props {
    faq: FaqData;
}

export function FaqForm({
    faq,
    onDone,
}: Partial<Props> & { onDone?: () => void }) {
    const isEditing = Boolean(faq);
    const [errorMessages, setErrorMessages] = useState<string[]>([]);
    const { data, setData, post, processing } = useForm({
        ...(isEditing ? { _method: 'PUT', _version: faq?.version ?? '' } : {}),
        question: faq?.question ?? '',
        answer: faq?.answer ?? '',
        sort_order: faq?.sort_order ?? 0,
        is_active: faq?.is_active ?? true,
    });

    const submit: FormEventHandler = (e) => {
        e.preventDefault();

        post(
            isEditing
                ? adminRoutes.faqs.update.url(faq!.id)
                : adminRoutes.faqs.store.url(),
            {
                preserveScroll: true,
                onSuccess: () => onDone?.(),
                onError: (errs) =>
                    setErrorMessages(
                        Object.values(errs).filter(Boolean) as string[],
                    ),
                // a save that fails for another reason must not pass unseen: say so, and stay in the form
                onHttpException: (response) => {
                    setErrorMessages([
                        response.status === 419
                            ? 'Your session has expired. Reload the page and sign in again.'
                            : `The server could not save this (error ${response.status}). Try again.`,
                    ]);

                    return false;
                },
                onNetworkError: () => {
                    setErrorMessages([
                        'Could not reach the server. Check your connection and try again.',
                    ]);

                    return false;
                },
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
                        {faq ? 'Edit FAQ' : 'Add FAQ'}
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
                            <label className={LABEL}>Question</label>
                            <input
                                aria-label="Question"
                                type="text"
                                value={data.question}
                                onChange={(e) =>
                                    setData('question', e.target.value)
                                }
                                placeholder="e.g. How do I get started?"
                                className={INPUT}
                            />
                        </div>
                        <div>
                            <label className={LABEL}>Answer</label>
                            <textarea
                                aria-label="Answer"
                                value={data.answer}
                                onChange={(e) =>
                                    setData('answer', e.target.value)
                                }
                                rows={6}
                                placeholder="Write the answer clients should see on the FAQ page."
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
                                    Active (visible on FAQ page)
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
                            href={adminRoutes.faqs.index.url()}
                            label="Cancel"
                        />
                    )}
                    <SaveAction
                        label={isEditing ? 'Update FAQ' : 'Save FAQ'}
                        disabled={processing}
                        processing={processing}
                    />
                </div>
            </form>
        </>
    );
}

export default function FaqCreate() {
    return <FaqForm />;
}

FaqCreate.layout = (page: ReactNode) => (
    <AdminLayout title="Add FAQ">{page}</AdminLayout>
);
