import type { ReactNode } from 'react';
import { Link } from '@inertiajs/react';
import AdminLayout from '@/components/Layout/AdminLayout';
import MessageSearch from '@/components/MessageSearch';
import adminRoutes from '@/routes/admin';

interface Props {
    rooms: { id: number; title: string }[];
    messages: { id: number; sender: string; body: string; at: string }[];
    selected: number | null;
}

export default function StaffChatArchive({ rooms, messages, selected }: Props) {
    return (
        <div className="mx-auto max-w-5xl space-y-4">
            <h1 className="text-2xl font-bold text-white">
                Staff chat archive
            </h1>
            <p className="text-sm text-zinc-400">
                Read only. Visible to Super Admins and the mother admin.
            </p>
            <div className="grid gap-6 sm:grid-cols-[16rem_1fr]">
                <ul className="space-y-1 text-sm">
                    {rooms.map((r) => (
                        <li key={r.id}>
                            <Link
                                href={adminRoutes.staffChat.index.url(r.id)}
                                className={
                                    selected === r.id
                                        ? 'font-bold text-white'
                                        : 'text-cyan-300'
                                }
                            >
                                {r.title}
                            </Link>
                        </li>
                    ))}
                </ul>
                {selected !== null && <MessageSearch param="chat_q" />}
                <ul className="space-y-2 text-sm text-zinc-300">
                    {messages.map((m) => (
                        <li key={m.id}>
                            <span className="text-xs text-zinc-500">
                                {m.sender} · {m.at}
                            </span>
                            <p className="whitespace-pre-wrap">{m.body}</p>
                        </li>
                    ))}
                </ul>
            </div>
        </div>
    );
}

StaffChatArchive.layout = (page: ReactNode) => (
    <AdminLayout title="Staff chat">{page}</AdminLayout>
);
