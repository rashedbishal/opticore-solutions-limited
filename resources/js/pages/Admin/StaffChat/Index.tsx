import type { ReactNode } from 'react';
import { Link } from '@inertiajs/react';
import { ArrowLeft, MessagesSquare, Paperclip, Search } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import AdminLayout from '@/components/Layout/AdminLayout';
import MessageSearch from '@/components/MessageSearch';
import adminRoutes from '@/routes/admin';

interface Message {
    id: number;
    sender: string;
    body: string;
    at: string;
}

interface Props {
    rooms: { id: number; title: string }[];
    messages: Message[];
    selected: number | null;
    q?: string;
}

/** The archive sends the latest messages only, up to this many. */
const MESSAGE_LIMIT = 300;
const ROOMS_BEFORE_SEARCH = 6;

const initials = (name: string) =>
    name
        .split(/\s+/)
        .filter((word) => /^[\p{L}\p{N}]/u.test(word) && word !== 'and')
        .slice(0, 2)
        .map((word) => word[0].toUpperCase())
        .join('');

/** "07 Dec 2026 13:02" as its day and its time. */
const splitTime = (at: string) => {
    const cut = at.lastIndexOf(' ');

    return { day: at.slice(0, cut), time: at.slice(cut + 1) };
};

/** An attachment arrives at the end of the text as "[file: name]". */
const splitFile = (body: string) => {
    const found = body.match(/\s*\[file: ([^\]]+)\]$/);

    return found
        ? { text: body.slice(0, found.index), file: found[1] }
        : { text: body, file: null };
};

function Avatar({ name, chosen = false }: { name: string; chosen?: boolean }) {
    return (
        <span
            aria-hidden="true"
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold ${chosen ? 'bg-blue-600 text-[#fff]' : 'bg-blue-500/15 text-blue-300'}`}
        >
            {initials(name)}
        </span>
    );
}

function Empty({ children }: { children: ReactNode }) {
    return (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center text-sm text-zinc-400">
            <MessagesSquare
                aria-hidden="true"
                className="h-8 w-8 text-zinc-500"
            />
            <p>{children}</p>
        </div>
    );
}

function Messages({ messages }: { messages: Message[] }) {
    return messages.map((m, i) => {
        const { day, time } = splitTime(m.at);
        const { text, file } = splitFile(m.body);
        const before = messages[i - 1];
        const newDay = !before || splitTime(before.at).day !== day;
        const newSender = newDay || before.sender !== m.sender;

        return (
            <li key={m.id} className={newSender && !newDay ? 'pt-4' : ''}>
                {newDay && (
                    <p className="flex items-center gap-3 py-4 text-xs font-semibold text-zinc-400 before:h-px before:flex-1 before:bg-slate-400/30 after:h-px after:flex-1 after:bg-slate-400/30">
                        {day}
                    </p>
                )}
                <div className="flex gap-3">
                    <div className="w-9 shrink-0">
                        {newSender && <Avatar name={m.sender} />}
                    </div>
                    <div className="min-w-0 flex-1">
                        {newSender && (
                            <p className="flex flex-wrap items-baseline gap-x-2">
                                <strong className="text-white">
                                    {m.sender}
                                </strong>
                                <span className="text-xs text-zinc-400">
                                    {time}
                                </span>
                            </p>
                        )}
                        {text && (
                            <p className="mt-0.5 max-w-prose wrap-anywhere whitespace-pre-wrap text-zinc-300">
                                {text}
                            </p>
                        )}
                        {file && (
                            <p className="mt-1 flex items-center gap-1.5 text-zinc-300">
                                <Paperclip
                                    aria-hidden="true"
                                    className="h-3.5 w-3.5 shrink-0"
                                />
                                <span className="min-w-0 wrap-anywhere">
                                    {file}
                                </span>
                            </p>
                        )}
                    </div>
                </div>
            </li>
        );
    });
}

export default function StaffChatArchive({
    rooms,
    messages,
    selected,
    q = '',
}: Props) {
    const [find, setFind] = useState('');
    const scroller = useRef<HTMLDivElement>(null);
    const room = rooms.find((r) => r.id === selected);
    const shown = rooms.filter((r) =>
        r.title.toLowerCase().includes(find.trim().toLowerCase()),
    );

    // a conversation opens at its newest message
    useEffect(() => {
        if (scroller.current) {
            scroller.current.scrollTop = scroller.current.scrollHeight;
        }
    }, [selected, q]);

    const count =
        messages.length === MESSAGE_LIMIT
            ? `Latest ${MESSAGE_LIMIT} messages`
            : `${messages.length} ${messages.length === 1 ? 'message' : 'messages'}`;

    return (
        <div className="mx-auto max-w-6xl space-y-4">
            <div>
                <h1 className="text-2xl font-bold text-white">
                    Staff chat archive
                </h1>
                <p className="mt-1 text-sm text-zinc-400">
                    Read only. Visible to Super Admins and the mother admin.
                </p>
            </div>

            <div className="flex h-[calc(100dvh-13rem)] min-h-[26rem] overflow-hidden rounded-2xl border border-violet-500/15 bg-[#060c1a]/80 text-sm">
                {/* phones show the list or the conversation, not both */}
                <nav
                    aria-label="Conversations"
                    className={`${selected !== null ? 'hidden md:flex' : 'flex'} w-full shrink-0 flex-col md:w-72 md:border-r md:border-slate-400/30`}
                >
                    <h2 className="px-5 pt-5 pb-3 font-bold text-white">
                        Conversations{' '}
                        <span className="font-normal text-zinc-400">
                            {rooms.length}
                        </span>
                    </h2>
                    {rooms.length > ROOMS_BEFORE_SEARCH && (
                        <div className="relative px-4 pb-3">
                            <Search
                                aria-hidden="true"
                                className="pointer-events-none absolute top-3 left-7 h-4 w-4 text-zinc-400"
                            />
                            <input
                                type="search"
                                aria-label="Find a conversation"
                                placeholder="Find a conversation"
                                value={find}
                                onChange={(e) => setFind(e.target.value)}
                                className="w-full rounded-lg border border-white/8 bg-white/4 py-2 pr-3 pl-9"
                            />
                        </div>
                    )}
                    {shown.length === 0 ? (
                        <Empty>
                            {rooms.length === 0
                                ? 'Staff have not started any conversations yet.'
                                : 'No conversation has that name.'}
                        </Empty>
                    ) : (
                        <ul className="min-h-0 flex-1 space-y-1 overflow-y-auto px-3 pb-3">
                            {shown.map((r) => (
                                <li key={r.id}>
                                    <Link
                                        href={adminRoutes.staffChat.index.url(
                                            r.id,
                                        )}
                                        preserveState
                                        data-plain
                                        aria-current={
                                            selected === r.id
                                                ? 'page'
                                                : undefined
                                        }
                                        className={`flex items-center gap-3 rounded-xl p-2.5 transition-colors ${selected === r.id ? 'bg-blue-500/15 font-semibold text-white' : 'text-zinc-300 hover:bg-blue-500/10'}`}
                                    >
                                        <Avatar
                                            name={r.title}
                                            chosen={selected === r.id}
                                        />
                                        <span className="line-clamp-2 min-w-0">
                                            {r.title || 'Untitled'}
                                        </span>
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    )}
                </nav>

                <section
                    aria-label={room?.title ?? 'Messages'}
                    className={`${selected === null ? 'hidden md:flex' : 'flex'} min-w-0 flex-1 flex-col`}
                >
                    {selected === null ? (
                        <Empty>Choose a conversation to read it.</Empty>
                    ) : (
                        <>
                            <header className="flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-slate-400/30 p-4">
                                <div className="flex min-w-48 flex-1 items-center gap-2">
                                    <Link
                                        href={adminRoutes.staffChat.index.url()}
                                        preserveState
                                        data-plain
                                        aria-label="All conversations"
                                        className="-ml-2 flex h-11 w-11 shrink-0 items-center justify-center text-white md:hidden"
                                    >
                                        <ArrowLeft
                                            aria-hidden="true"
                                            className="h-5 w-5"
                                        />
                                    </Link>
                                    <div className="min-w-0">
                                        <h2 className="font-bold wrap-anywhere text-white">
                                            {room?.title ?? 'Conversation'}
                                        </h2>
                                        <p className="text-xs text-zinc-400">
                                            {q ? `${count} found` : count}
                                        </p>
                                    </div>
                                </div>
                                <div className="w-full lg:w-80">
                                    <MessageSearch
                                        key={selected}
                                        param="chat_q"
                                    />
                                </div>
                            </header>
                            {messages.length === 0 ? (
                                <Empty>
                                    {q
                                        ? `No message matches “${q}”.`
                                        : 'No messages in this conversation yet.'}
                                </Empty>
                            ) : (
                                <div
                                    ref={scroller}
                                    tabIndex={0}
                                    role="region"
                                    aria-label="Message history"
                                    className="min-h-0 flex-1 overflow-y-auto px-4 pb-5 sm:px-5"
                                >
                                    <ul>
                                        <Messages messages={messages} />
                                    </ul>
                                </div>
                            )}
                        </>
                    )}
                </section>
            </div>
        </div>
    );
}

StaffChatArchive.layout = (page: ReactNode) => (
    <AdminLayout title="Staff chat">{page}</AdminLayout>
);
