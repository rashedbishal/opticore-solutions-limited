import type { ReactNode } from 'react';
import { Head, useForm } from '@inertiajs/react';
import StaffLayout from '@/components/Layout/StaffLayout';

interface Props {
    announcements: {
        id: number;
        title: string;
        body: string;
        sender: string;
        sent: string;
    }[];
    can_post_to_team: boolean;
}

export default function StaffAnnouncements({
    announcements,
    can_post_to_team,
}: Props) {
    const form = useForm({ title: '', body: '' });

    return (
        <>
            <Head title="News" />
            <h1 className="text-3xl font-black">News</h1>

            {/* the wide column: the form on the left, the posts on the right (only when there is a form) */}
            <div
                className={
                    can_post_to_team ? 'portal-split portal-split-wide' : ''
                }
            >
                {can_post_to_team && (
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            form.post('/staff/announcements', {
                                preserveScroll: true,
                                onSuccess: () => form.reset(),
                            });
                        }}
                        className="neo-panel mt-6 space-y-3 rounded-2xl p-6"
                    >
                        <h2 className="text-lg font-bold">Tell your team</h2>
                        <div>
                            <label
                                htmlFor="title"
                                className="mb-1 block text-xs font-bold"
                            >
                                Title
                            </label>
                            <input
                                id="title"
                                value={form.data.title}
                                onChange={(e) =>
                                    form.setData('title', e.target.value)
                                }
                                className="w-full rounded-xl border border-theme bg-theme-surface px-3 py-2 text-sm"
                            />
                        </div>
                        <div>
                            <label
                                htmlFor="body"
                                className="mb-1 block text-xs font-bold"
                            >
                                Message
                            </label>
                            <textarea
                                id="body"
                                rows={3}
                                value={form.data.body}
                                onChange={(e) =>
                                    form.setData('body', e.target.value)
                                }
                                className="w-full rounded-xl border border-theme bg-theme-surface px-3 py-2 text-sm"
                            />
                        </div>
                        <button
                            type="submit"
                            disabled={
                                form.processing ||
                                !form.data.title ||
                                !form.data.body
                            }
                            className="rounded-xl bg-foreground px-5 py-2 text-xs font-black tracking-widest text-background uppercase disabled:opacity-50"
                        >
                            Send to my department
                        </button>
                    </form>
                )}

                {announcements.length === 0 ? (
                    <p className="mt-6 text-sm text-theme-muted">
                        Nothing yet.
                    </p>
                ) : (
                    <ul className="mt-6 space-y-3">
                        {announcements.map((a) => (
                            <li
                                key={a.id}
                                className="neo-panel rounded-2xl p-5 text-sm"
                            >
                                <p className="font-bold">{a.title}</p>
                                <p className="mt-1 whitespace-pre-line">
                                    {a.body}
                                </p>
                                <p className="mt-2 text-xs text-theme-muted">
                                    {a.sent} · {a.sender}
                                </p>
                            </li>
                        ))}
                    </ul>
                )}
            </div>
        </>
    );
}

StaffAnnouncements.layout = (page: ReactNode) => (
    <StaffLayout>{page}</StaffLayout>
);
