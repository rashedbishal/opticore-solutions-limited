import type { ReactNode } from 'react';
import { Head, Link, router, useForm, usePoll } from '@inertiajs/react';
import { useEcho } from '@laravel/echo-react';
import { useState } from 'react';
import GlassSelect from '@/cms-glass/GlassSelect';
import { startCall } from '@/components/Calls/CallCenter';
import StaffLayout from '@/components/Layout/StaffLayout';
import MessageSearch from '@/components/MessageSearch';
import useEchoReady from '@/hooks/useEchoReady';
import { ask } from '@/lib/ask';

interface Props {
    me: number;
    is_team_leader: boolean;
    rooms: { id: number; title: string; unread: number }[];
    room: {
        id: number;
        title: string;
        members: string[];
        member_ids?: number[];
        is_group?: boolean;
    } | null;
    messages: {
        id: number;
        mine: boolean;
        seen_by?: string[];
        sender: string;
        body: string;
        file?: string | null;
        at: string;
    }[];
    colleagues: { id: number; name: string; presence?: string }[];
    my_status?: string | null;
    calls?: { id: number; text: string; at: string }[];
}

const INPUT =
    'rounded-xl border border-theme bg-theme-surface px-3 py-2 text-sm';

function Listener({ roomId }: { roomId: number }) {
    useEcho(`staff.chat.${roomId}`, 'StaffChatMessageSent', () =>
        router.reload({ only: ['messages', 'rooms'] }),
    );

    return null;
}

/** Voice and video buttons. A call holds four people: you and three others. */
function CallButtons({ people }: { people: { id: number; name: string }[] }) {
    const [picked, setPicked] = useState<number[]>([]);
    const choosing = people.length > 3;
    const chosen = choosing
        ? people.filter((p) => picked.includes(p.id))
        : people;

    if (people.length === 0) {
        return null;
    }

    return (
        <div className="my-3 space-y-3 text-xs">
            {choosing && (
                <details>
                    <summary className="cursor-pointer">
                        Choose up to three to call ({chosen.length})
                    </summary>
                    {people.map((p) => (
                        <label key={p.id} className="mr-3 inline-flex gap-1">
                            <input
                                type="checkbox"
                                checked={picked.includes(p.id)}
                                disabled={
                                    !picked.includes(p.id) && picked.length >= 3
                                }
                                onChange={(e) =>
                                    setPicked(
                                        e.target.checked
                                            ? [...picked, p.id]
                                            : picked.filter(
                                                  (id) => id !== p.id,
                                              ),
                                    )
                                }
                            />
                            {p.name}
                        </label>
                    ))}
                </details>
            )}
            <div className="flex gap-3 font-bold text-cyan-700 dark:text-cyan-400">
                {[false, true].map((video) => (
                    <button
                        key={String(video)}
                        type="button"
                        disabled={chosen.length === 0}
                        onClick={() =>
                            startCall({
                                people: chosen.map((p) => ({
                                    id: p.id,
                                    name: p.name,
                                })),
                                video,
                            })
                        }
                        className="disabled:opacity-40"
                    >
                        {video ? 'Video call' : 'Voice call'}
                    </button>
                ))}
            </div>
        </div>
    );
}

export default function StaffChat({
    is_team_leader,
    rooms,
    room,
    messages,
    colleagues,
    my_status,
    calls = [],
    me,
}: Props) {
    const echoReady = useEchoReady();
    const form = useForm<{ body: string; file: File | null }>({
        body: '',
        file: null,
    });
    const [name, setName] = useState('');
    const [members, setMembers] = useState<number[]>([]);

    // Fallback for when the real-time server is not reachable.
    usePoll(20000, { only: ['messages', 'rooms', 'colleagues'] });

    const send = () => {
        if (!room || (!form.data.body.trim() && !form.data.file)) {
            return;
        }

        form.post(`/staff/chat/${room.id}`, {
            preserveScroll: true,
            forceFormData: true,
            onSuccess: () => form.reset(),
        });
    };

    return (
        <>
            <Head title="Chat" />
            <h1 className="text-3xl font-black">Chat</h1>
            {echoReady && room && <Listener roomId={room.id} />}

            <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-[14rem_minmax(0,1fr)]">
                <aside
                    className={`space-y-3 text-sm ${room ? 'max-sm:hidden' : ''}`}
                >
                    <label className="flex items-center gap-2">
                        My status
                        <GlassSelect
                            value={my_status ?? ''}
                            onChange={(e) =>
                                router.put(
                                    '/staff/chat/presence',
                                    { status: e.target.value || null },
                                    { preserveScroll: true },
                                )
                            }
                            className={INPUT}
                        >
                            <option value="">Automatic</option>
                            <option value="busy">Busy</option>
                            <option value="away">Away</option>
                        </GlassSelect>
                    </label>
                    <GlassSelect
                        aria-label="Message a colleague"
                        value=""
                        onChange={(e) =>
                            e.target.value &&
                            router.post('/staff/chat/direct', {
                                employee_id: e.target.value,
                            })
                        }
                        className={`${INPUT} w-full`}
                    >
                        <option value="">Message a colleague…</option>
                        {colleagues.map((c) => (
                            <option key={c.id} value={c.id}>
                                {c.name}
                                {c.presence && c.presence !== 'offline'
                                    ? ` · ${c.presence}`
                                    : ''}
                            </option>
                        ))}
                    </GlassSelect>
                    <ul className="space-y-1">
                        {rooms.map((r) => (
                            <li key={r.id}>
                                <Link
                                    href={`/staff/chat/${r.id}`}
                                    aria-current={
                                        room?.id === r.id ? 'page' : undefined
                                    }
                                    className={`flex flex-nowrap items-center justify-between! gap-2 rounded-lg px-4 py-2 whitespace-normal! ${room?.id === r.id ? 'bg-foreground font-bold text-background' : ''}`}
                                >
                                    <span className="min-w-0">{r.title}</span>
                                    {r.unread > 0 && (
                                        <span className="rounded-full bg-cyan-500 px-2 text-xs font-bold text-white">
                                            {r.unread}
                                        </span>
                                    )}
                                </Link>
                            </li>
                        ))}
                    </ul>
                    {is_team_leader && (
                        <details>
                            <summary className="cursor-pointer font-bold">
                                New group
                            </summary>
                            <div className="mt-2 space-y-2">
                                <input
                                    aria-label="Group name"
                                    placeholder="Group name"
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                    className={`${INPUT} w-full`}
                                />
                                <div className="max-h-40 overflow-y-auto">
                                    {colleagues.map((c) => (
                                        <label
                                            key={c.id}
                                            className="flex items-center gap-2"
                                        >
                                            <input
                                                type="checkbox"
                                                checked={members.includes(c.id)}
                                                onChange={(e) =>
                                                    setMembers(
                                                        e.target.checked
                                                            ? [...members, c.id]
                                                            : members.filter(
                                                                  (m) =>
                                                                      m !==
                                                                      c.id,
                                                              ),
                                                    )
                                                }
                                            />
                                            {c.name}
                                        </label>
                                    ))}
                                </div>
                                <button
                                    type="button"
                                    disabled={!name || members.length === 0}
                                    onClick={() =>
                                        router.post('/staff/chat/groups', {
                                            name,
                                            member_ids: members,
                                        })
                                    }
                                    className="rounded-lg border border-theme px-3 py-1 text-xs font-bold disabled:opacity-50"
                                >
                                    Create
                                </button>
                            </div>
                        </details>
                    )}
                    <Link
                        href="/staff/call-check"
                        className="text-xs font-bold text-cyan-700 dark:text-cyan-400"
                    >
                        Check my computer for calls
                    </Link>
                    {calls.length > 0 && (
                        <details>
                            <summary className="cursor-pointer font-bold">
                                Recent calls
                            </summary>
                            <ul className="mt-1 space-y-1 text-xs">
                                {calls.map((c) => (
                                    <li key={c.id}>
                                        {c.text}
                                        <span className="block text-theme-muted">
                                            {c.at}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        </details>
                    )}
                </aside>

                <section>
                    {room === null ? (
                        <p className="text-sm text-theme-muted">
                            Pick a conversation.
                        </p>
                    ) : (
                        <>
                            {/* phones show the list or the conversation, not both */}
                            <Link
                                href="/staff/chat"
                                className="text-sm font-bold text-cyan-700 sm:hidden dark:text-cyan-400"
                            >
                                ← All chats
                            </Link>
                            <h2 className="font-bold">{room.title}</h2>
                            <CallButtons
                                key={room.id}
                                people={colleagues.filter(
                                    (c) =>
                                        c.id !== me &&
                                        room.member_ids?.includes(c.id),
                                )}
                            />
                            <p className="mb-3 text-xs text-theme-muted">
                                {room.members.join(', ')}
                            </p>
                            {room.is_group && (
                                <div className="mb-3 flex flex-wrap items-center gap-3 text-xs">
                                    {is_team_leader && (
                                        <GlassSelect
                                            aria-label="Add a colleague to this group"
                                            value=""
                                            onChange={(e) =>
                                                e.target.value &&
                                                router.post(
                                                    `/staff/chat/${room.id}/members`,
                                                    {
                                                        employee_id:
                                                            e.target.value,
                                                    },
                                                    { preserveScroll: true },
                                                )
                                            }
                                            className={INPUT}
                                        >
                                            <option value="">
                                                Add someone…
                                            </option>
                                            {colleagues
                                                .filter(
                                                    (c) =>
                                                        !room.member_ids?.includes(
                                                            c.id,
                                                        ),
                                                )
                                                .map((c) => (
                                                    <option
                                                        key={c.id}
                                                        value={c.id}
                                                    >
                                                        {c.name}
                                                    </option>
                                                ))}
                                        </GlassSelect>
                                    )}
                                    <button
                                        type="button"
                                        className="font-bold text-red-500"
                                        onClick={async () =>
                                            (await ask('Leave this group?', {
                                                yes: 'Leave group',
                                                danger: true,
                                            })) &&
                                            router.post(
                                                `/staff/chat/${room.id}/leave`,
                                            )
                                        }
                                    >
                                        Leave group
                                    </button>
                                </div>
                            )}
                            <MessageSearch param="chat_q" />
                            <ul className="neo-panel mt-3 flex max-h-[28rem] flex-col-reverse gap-2 overflow-y-auto rounded-2xl p-4 text-sm">
                                {[...messages].reverse().map((m) => (
                                    <li
                                        key={m.id}
                                        className={m.mine ? 'text-right' : ''}
                                    >
                                        <p className="text-xs text-theme-muted">
                                            {m.mine ? 'You' : m.sender} · {m.at}
                                        </p>
                                        <p className="whitespace-pre-wrap">
                                            {m.body}
                                        </p>
                                        {m.mine &&
                                            (m.seen_by?.length ?? 0) > 0 && (
                                                <p className="text-[10px] text-theme-muted">
                                                    Seen
                                                    {room?.is_group
                                                        ? ` by ${m.seen_by?.join(', ')}`
                                                        : ''}
                                                </p>
                                            )}
                                        {m.file && (
                                            <a
                                                href={`/staff/chat/files/${m.id}`}
                                                className="font-bold text-cyan-700 dark:text-cyan-400"
                                            >
                                                {m.file}
                                            </a>
                                        )}
                                    </li>
                                ))}
                            </ul>
                            <div className="mt-3 flex gap-2">
                                <textarea
                                    aria-label="Message"
                                    rows={2}
                                    value={form.data.body}
                                    onChange={(e) =>
                                        form.setData('body', e.target.value)
                                    }
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter' && !e.shiftKey) {
                                            e.preventDefault();
                                            send();
                                        }
                                    }}
                                    className={`${INPUT} flex-1`}
                                />
                                <button
                                    type="button"
                                    onClick={send}
                                    disabled={
                                        form.processing ||
                                        (!form.data.body && !form.data.file)
                                    }
                                    className="self-end rounded-xl bg-foreground px-5 py-3 text-xs font-black tracking-widest text-background uppercase disabled:opacity-50"
                                >
                                    Send
                                </button>
                            </div>
                            <input
                                key={form.data.file ? 'picked' : 'empty'}
                                type="file"
                                aria-label="Attach a file"
                                onChange={(e) =>
                                    e.target.files?.[0] &&
                                    form.setData('file', e.target.files[0])
                                }
                                className="mt-2 text-xs"
                            />
                            {form.data.file && (
                                <p className="text-xs">{form.data.file.name}</p>
                            )}
                            <p className="mt-1 text-xs text-theme-muted">
                                Messages cannot be edited or deleted.
                            </p>
                        </>
                    )}
                </section>
            </div>
        </>
    );
}

StaffChat.layout = (page: ReactNode) => <StaffLayout>{page}</StaffLayout>;
