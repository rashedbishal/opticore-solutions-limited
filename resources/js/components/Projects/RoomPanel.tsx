import { useForm } from '@inertiajs/react';
import { useState } from 'react';
import { QUIET_SMALL } from '@/cms-glass/buttons';
import GlassSelect from '@/cms-glass/GlassSelect';
import MessageSearch from '@/components/MessageSearch';
import VoiceButton from '@/components/Projects/VoiceButton';

export interface RoomMessage {
    id: number;
    sender: string;
    from_client: boolean;
    internal: boolean;
    sub_project_id: string | null;
    body: string;
    file: string | null;
    at: string;
    seen_by?: string[];
}

interface Props {
    messages: RoomMessage[];
    postUrl: string;
    fileUrl: (id: number) => string;
    /** Staff see the internal tab; clients never receive internal messages at all. */
    staff?: boolean;
    threads?: { id: string; name: string }[];
    /** URL builder for translating one message, when staff may. */
    translateUrl?: (id: number) => string;
}

const FIELD =
    'rounded-lg border border-theme bg-theme-surface px-3 py-2 text-sm';

/** The messages on a project, used by clients, employees and admins. */
export default function RoomPanel({
    messages,
    postUrl,
    fileUrl,
    staff = false,
    threads = [],
    translateUrl,
}: Props) {
    const [translated, setTranslated] = useState<Record<number, string>>({});
    const translate = async (id: number) => {
        setTranslated((t) => ({ ...t, [id]: '…' }));
        const response = await fetch(translateUrl!(id), {
            method: 'POST',
            headers: {
                Accept: 'application/json',
                'X-CSRF-TOKEN':
                    document.querySelector<HTMLMetaElement>(
                        'meta[name="csrf-token"]',
                    )?.content ?? '',
            },
        });
        const data = response.ok ? await response.json() : null;

        setTranslated((t) => ({
            ...t,
            [id]: data?.text ?? 'Could not translate.',
        }));
    };
    const [tab, setTab] = useState<'client' | 'internal'>('client');
    const [thread, setThread] = useState('');
    const form = useForm<{ body: string; file: File | null }>({
        body: '',
        file: null,
    });
    const shown = messages.filter(
        (m) =>
            m.internal === (tab === 'internal') &&
            (!thread || m.sub_project_id === thread),
    );

    return (
        <div className="space-y-3 text-sm">
            <MessageSearch param="room_q" label="Search this room" />
            <div className="flex flex-wrap items-center gap-2">
                {staff &&
                    (['client', 'internal'] as const).map((t) => (
                        <button
                            key={t}
                            type="button"
                            aria-pressed={tab === t}
                            onClick={() => setTab(t)}
                            className={`rounded-full px-4 py-1 text-xs font-bold ${tab === t ? 'bg-foreground text-background' : 'border border-theme'}`}
                        >
                            {t === 'client'
                                ? 'With the client'
                                : 'Internal (client cannot see)'}
                        </button>
                    ))}
                {threads.length > 0 && (
                    <GlassSelect
                        aria-label="Part of the project"
                        value={thread}
                        onChange={(e) => setThread(e.target.value)}
                        className={`${FIELD} ml-auto`}
                    >
                        <option value="">Whole project</option>
                        {threads.map((t) => (
                            <option key={t.id} value={t.id}>
                                {t.name}
                            </option>
                        ))}
                    </GlassSelect>
                )}
            </div>

            <ul className="flex max-h-96 flex-col-reverse gap-2 overflow-y-auto rounded-xl border border-theme p-3">
                {shown.length === 0 && (
                    <li className="text-theme-muted">No messages yet.</li>
                )}
                {[...shown].reverse().map((m) => (
                    <li key={m.id}>
                        <p className="text-xs text-theme-muted">
                            {m.sender}
                            {m.from_client && ' (client)'} · {m.at}
                        </p>
                        <p className="whitespace-pre-wrap">{m.body}</p>
                        {staff && translateUrl && (
                            <button
                                type="button"
                                onClick={() => void translate(m.id)}
                                className={QUIET_SMALL}
                            >
                                Translate
                            </button>
                        )}
                        {translated[m.id] && (
                            <p className="text-xs text-theme-muted italic">
                                {translated[m.id]}
                            </p>
                        )}
                        {m.file && (
                            <a
                                href={fileUrl(m.id)}
                                className="font-bold text-cyan-500"
                            >
                                {m.file}
                            </a>
                        )}
                        {staff && (m.seen_by?.length ?? 0) > 0 && (
                            <p className="text-xs text-theme-muted">
                                Seen by {m.seen_by?.join(', ')}
                            </p>
                        )}
                    </li>
                ))}
            </ul>

            <form
                onSubmit={(e) => {
                    e.preventDefault();
                    form.transform((data) => ({
                        ...data,
                        internal: staff && tab === 'internal',
                        sub_project_id: thread || null,
                    }));
                    form.post(postUrl, {
                        preserveScroll: true,
                        forceFormData: true,
                        onSuccess: () => form.reset(),
                    });
                }}
                className="space-y-2"
            >
                <textarea
                    aria-label="Message"
                    rows={2}
                    placeholder={
                        tab === 'internal'
                            ? 'Note for the team only'
                            : 'Write a message'
                    }
                    value={form.data.body}
                    onChange={(e) => form.setData('body', e.target.value)}
                    className={`${FIELD} w-full`}
                />
                <div className="flex flex-wrap items-center gap-3">
                    <input
                        key={form.data.file ? 'picked' : 'empty'}
                        type="file"
                        aria-label="Attach a file"
                        onChange={(e) =>
                            e.target.files?.[0] &&
                            form.setData('file', e.target.files[0])
                        }
                        className="min-h-10 max-w-full py-2.5 text-xs"
                    />
                    <VoiceButton
                        onRecorded={(file) => form.setData('file', file)}
                    />
                    {form.data.file && (
                        <span className="text-xs">{form.data.file.name}</span>
                    )}
                    <button
                        type="submit"
                        disabled={
                            form.processing ||
                            (!form.data.body && !form.data.file)
                        }
                        className="ml-auto rounded-lg border border-theme px-4 py-2 text-xs font-bold disabled:opacity-50"
                    >
                        Send
                    </button>
                </div>
                {form.errors.body && (
                    <p className="text-xs text-red-500">{form.errors.body}</p>
                )}
            </form>
        </div>
    );
}
