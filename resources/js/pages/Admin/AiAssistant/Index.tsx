import type { ReactNode } from 'react';
import { router } from '@inertiajs/react';
import { useState } from 'react';
import { QUIET_DANGER } from '@/cms-glass/buttons';
import { SaveAction } from '@/components/Admin/RowActions';
import AdminLayout from '@/components/Layout/AdminLayout';
import { askDelete } from '@/lib/ask';
import { ask } from '@/lib/ask';
import adminRoutes from '@/routes/admin';

const INPUT =
    'w-full rounded-lg border border-white/8 bg-white/4 px-3 py-2 text-sm text-white outline-none focus:border-violet-500/50';
const CARD = 'rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-4';
const BUTTON =
    'rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-sm text-zinc-200 disabled:opacity-50';

interface Entry {
    id: number;
    title: string;
    body: string;
    approved: boolean;
}

interface Props {
    enabled: boolean;
    translation?: boolean;
    explanations?: boolean;
    cap: number;
    handover?: string;
    used: number;
    has_key: boolean;
    is_super: boolean;
    knowledge: Entry[];
    replies: {
        id: number;
        question: string;
        answer: string | null;
        failed: boolean;
    }[];
}

const routes = adminRoutes.aiAssistant;

function EntryCard({ entry, isSuper }: { entry: Entry; isSuper: boolean }) {
    const [title, setTitle] = useState(entry.title);
    const [body, setBody] = useState(entry.body);
    const changed = title !== entry.title || body !== entry.body;

    return (
        <li className={`${CARD} space-y-2`}>
            <input
                aria-label="Title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className={INPUT}
            />
            <textarea
                aria-label="Information"
                rows={4}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                className={INPUT}
            />
            <div className="flex flex-wrap items-center gap-2">
                <span
                    className={`mr-auto text-xs ${entry.approved ? 'text-emerald-400' : 'text-amber-300'}`}
                >
                    {entry.approved ? 'Approved' : 'Waiting for approval'}
                </span>
                <SaveAction
                    label="Save"
                    type="button"
                    onClick={() =>
                        router.put(
                            routes.knowledge.update.url(entry.id),
                            { title, body },
                            { preserveScroll: true },
                        )
                    }
                    disabled={!changed}
                />
                {isSuper && !entry.approved && !changed && (
                    <button
                        type="button"
                        className={BUTTON}
                        onClick={() =>
                            router.post(
                                routes.knowledge.approve.url(entry.id),
                                {},
                                { preserveScroll: true },
                            )
                        }
                    >
                        Approve
                    </button>
                )}
                <button
                    type="button"
                    className={QUIET_DANGER}
                    onClick={async () =>
                        (await askDelete(entry.title)) &&
                        router.delete(routes.knowledge.destroy.url(entry.id), {
                            preserveScroll: true,
                        })
                    }
                >
                    Delete
                </button>
            </div>
        </li>
    );
}

export default function AiAssistant({
    enabled,
    translation = false,
    explanations = false,
    cap,
    handover = '',
    used,
    has_key,
    is_super,
    knowledge,
    replies,
}: Props) {
    const [title, setTitle] = useState('');
    const [body, setBody] = useState('');

    return (
        <div className="mx-auto max-w-4xl space-y-5 text-sm text-zinc-300">
            <h1 className="text-2xl font-bold text-white">
                AI assistant in client chat
            </h1>

            <div className={`${CARD} space-y-2`}>
                <p>
                    It is{' '}
                    <strong
                        className={
                            enabled ? 'text-emerald-400' : 'text-zinc-400'
                        }
                    >
                        {enabled ? 'ON' : 'OFF'}
                    </strong>
                    . Replies this month: {used} of {cap}.
                </p>
                {!has_key && (
                    <p className="text-amber-300">
                        No AI key is set on the server, so it cannot answer.
                    </p>
                )}
                <p className="text-xs text-zinc-500">
                    It sends only the chat text to Google. Your terms and
                    privacy page must tell clients this before you turn it on.
                </p>
                {is_super && (
                    <label className="flex items-center gap-2 text-xs text-zinc-400">
                        <input
                            type="checkbox"
                            checked={translation}
                            disabled={!enabled}
                            onChange={(e) =>
                                router.post(
                                    '/admin/ai-assistant/translation',
                                    { enabled: e.target.checked },
                                    { preserveScroll: true },
                                )
                            }
                        />
                        Let staff translate project chat messages (the text of
                        one message is sent to Google when they press Translate)
                    </label>
                )}
                {is_super && (
                    <label className="flex items-center gap-2 text-xs text-zinc-400">
                        <input
                            type="checkbox"
                            checked={explanations}
                            disabled={!enabled}
                            onChange={(e) =>
                                router.post(
                                    '/admin/ai-assistant/explanations',
                                    { enabled: e.target.checked },
                                    { preserveScroll: true },
                                )
                            }
                        />
                        Let the AI explain project risk warnings in plain words
                        (only the warning counts are sent, no names or files)
                    </label>
                )}
                {is_super && (
                    <label className="block text-xs text-zinc-400">
                        Hand over to a person when a message contains (comma
                        separated)
                        <input
                            defaultValue={handover}
                            onBlur={(e) =>
                                e.target.value !== handover &&
                                router.put(
                                    '/admin/ai-assistant/handover',
                                    { words: e.target.value },
                                    { preserveScroll: true },
                                )
                            }
                            className="mt-1 block w-full rounded-lg border border-white/8 bg-white/4 px-3 py-1.5 text-sm text-white"
                        />
                    </label>
                )}
                {is_super && (
                    <button
                        type="button"
                        className={BUTTON}
                        onClick={async () =>
                            (await ask(
                                enabled
                                    ? 'Turn the assistant off?'
                                    : 'Turn the assistant on?',
                                {
                                    detail: enabled
                                        ? undefined
                                        : 'Clients will get automatic answers.',
                                    yes: enabled ? 'Turn off' : 'Turn on',
                                },
                            )) &&
                            router.post(
                                routes.toggle.url(),
                                { enabled: !enabled },
                                { preserveScroll: true },
                            )
                        }
                    >
                        {enabled ? 'Turn off' : 'Turn on'}
                    </button>
                )}
            </div>

            <h2 className="text-lg font-bold text-white">What it may say</h2>
            <ul className="space-y-2">
                {knowledge.map((k) => (
                    <EntryCard
                        key={`${k.id}-${k.approved}`}
                        entry={k}
                        isSuper={is_super}
                    />
                ))}
            </ul>
            <div className={`${CARD} space-y-2`}>
                <input
                    aria-label="New title"
                    placeholder="Title (for example: Our services)"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className={INPUT}
                />
                <textarea
                    aria-label="New information"
                    placeholder="Information. Do not put prices here."
                    rows={4}
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    className={INPUT}
                />
                <button
                    type="button"
                    className={BUTTON}
                    disabled={!title || !body}
                    onClick={() =>
                        router.post(
                            routes.knowledge.store.url(),
                            { title, body },
                            {
                                preserveScroll: true,
                                onSuccess: () => {
                                    setTitle('');
                                    setBody('');
                                },
                            },
                        )
                    }
                >
                    Add
                </button>
            </div>

            <h2 className="text-lg font-bold text-white">What it has said</h2>
            <ul className="space-y-2">
                {replies.map((r) => (
                    <li key={r.id} className={CARD}>
                        <p className="text-zinc-500">{r.question}</p>
                        <p className={r.failed ? 'text-red-400' : undefined}>
                            {r.failed ? 'Could not answer' : r.answer}
                        </p>
                    </li>
                ))}
            </ul>
        </div>
    );
}

AiAssistant.layout = (page: ReactNode) => (
    <AdminLayout title="AI assistant">{page}</AdminLayout>
);
