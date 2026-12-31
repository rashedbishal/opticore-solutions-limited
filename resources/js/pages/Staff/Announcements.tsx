import type { ReactNode } from 'react';
import { Head, useForm } from '@inertiajs/react';
import StaffLayout from '@/components/Layout/StaffLayout';
import CharacterCount from '@/components/UI/CharacterCount';
import {
    BODY_MAX,
    TITLE_MAX,
    countCharacters,
    textProblem,
} from '@/lib/announcement';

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
    const { title, body } = form.data;
    const missing = textProblem(title, body);
    const errors = form.errors as Record<string, string | undefined>;
    const problem = (key: string) =>
        errors[key] && (
            <p role="alert" className="mt-1 text-sm text-red-400">
                {errors[key]}
            </p>
        );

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
                                onChange={(e) => {
                                    form.setData('title', e.target.value);
                                    form.clearErrors('title');
                                }}
                                aria-invalid={
                                    !!errors.title ||
                                    countCharacters(title) > TITLE_MAX
                                }
                                aria-describedby="title-count"
                                className="w-full rounded-xl border border-theme bg-theme-surface px-3 py-2 text-sm"
                            />
                            <CharacterCount
                                id="title-count"
                                text={title}
                                max={TITLE_MAX}
                                className="text-theme-muted"
                            />
                            {problem('title')}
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
                                onChange={(e) => {
                                    form.setData('body', e.target.value);
                                    form.clearErrors('body');
                                }}
                                aria-invalid={
                                    !!errors.body ||
                                    countCharacters(body) > BODY_MAX
                                }
                                aria-describedby="body-count"
                                className="w-full rounded-xl border border-theme bg-theme-surface px-3 py-2 text-sm"
                            />
                            <CharacterCount
                                id="body-count"
                                text={body}
                                max={BODY_MAX}
                                className="text-theme-muted"
                            />
                            {problem('body')}
                        </div>
                        <button
                            type="submit"
                            disabled={form.processing || missing !== null}
                            aria-describedby="send-hint"
                            className="rounded-xl bg-foreground px-5 py-2 text-xs font-black tracking-widest text-background uppercase disabled:opacity-50"
                        >
                            {form.processing
                                ? 'Sending…'
                                : 'Send to my department'}
                        </button>
                        <p
                            id="send-hint"
                            role="status"
                            className="text-sm text-theme-muted"
                        >
                            {missing}
                        </p>
                        {problem('audience')}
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
