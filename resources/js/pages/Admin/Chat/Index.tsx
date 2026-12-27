import type { ReactNode } from 'react';
import { Link, useForm } from '@inertiajs/react';
import { AnimatePresence, m as motion } from 'framer-motion';
import { User, Bot, Mail, Sparkles, ChevronDown } from 'lucide-react';
import React, { useState } from 'react';
import { CmsDeleteDialog } from '@/components/Admin/CmsDeleteDialog';
import { DeleteAction } from '@/components/Admin/RowActions';
import AdminLayout from '@/components/Layout/AdminLayout';
import adminRoutes from '@/routes/admin';

interface ChatMessage {
    id: number;
    sender: 'user' | 'ai';
    content: string;
    created_at: string;
}

interface ChatSession {
    id: number;
    session_id: string;
    title: string | null;
    messages_count: number;
    created_at: string;
    messages?: ChatMessage[];
}

interface PaginationLink {
    url: string | null;
    label: string;
    active: boolean;
}

interface Props {
    sessions: {
        data: ChatSession[];
        links: PaginationLink[];
        total: number;
    };
}

function decodePaginationLabel(label: string): string {
    return label.replace(/&laquo;/g, '«').replace(/&raquo;/g, '»');
}

export default function ChatIndex({ sessions }: Props) {
    const { delete: destroy } = useForm();
    const [expandedId, setExpandedId] = useState<number | null>(null);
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

    const handleDelete = (id: number, e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();

        requestDelete(
            () => {
                destroy(adminRoutes.chats.destroy.url(id));
            },
            sessions.data.find((item) => item.id === id)?.title ??
                'Untitled chat',
        );
    };

    const toggleExpand = (id: number) => {
        setExpandedId(expandedId === id ? null : id);
    };

    const hasPagination =
        sessions.links.filter((l) => l.url !== null).length > 2;

    return (
        <div className="mx-auto max-w-6xl space-y-6">
            <CmsDeleteDialog
                open={deleteTarget !== null}
                name={deleteName}
                onConfirm={confirmDelete}
                onCancel={cancelDelete}
            />
            <div className="mb-2 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
                <div>
                    <h1 className="text-2xl font-bold text-white">
                        Chat Archive
                    </h1>
                </div>
                <div className="flex items-center gap-2 rounded-full border border-violet-500/20 bg-violet-500/5 px-3 py-1.5 text-xs font-medium text-violet-300 backdrop-blur-md">
                    <Sparkles className="h-4 w-4" />
                    <span>{sessions.total} threads</span>
                </div>
            </div>

            <div className="relative overflow-hidden rounded-2xl border border-violet-500/15 bg-[#060c1a]/80 shadow-2xl backdrop-blur-2xl">
                <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-violet-500/40 to-transparent" />
                <div className="divide-y divide-white/4">
                    <AnimatePresence initial={false}>
                        {sessions.data.map((session) => {
                            const isExpanded = expandedId === session.id;

                            return (
                                <motion.div
                                    layout
                                    key={session.id}
                                    className={`group transition-colors duration-200 ${
                                        isExpanded
                                            ? 'bg-violet-500/5'
                                            : 'hover:bg-violet-500/5'
                                    }`}
                                >
                                    {/* Email Row */}
                                    <div
                                        className="flex cursor-pointer flex-nowrap items-center gap-3 px-4 py-4 sm:gap-4 sm:px-6"
                                        onClick={() => toggleExpand(session.id)}
                                    >
                                        <div className="flex flex-none flex-nowrap items-center gap-4">
                                            <div
                                                className={`hidden h-2 w-2 rounded-full transition-colors duration-300 sm:block ${isExpanded ? 'bg-violet-500 shadow-[0_0_8px_rgba(139,92,246,0.8)]' : 'bg-transparent group-hover:bg-violet-500/30'}`}
                                            />
                                            <div className="flex h-10 w-10 items-center justify-center rounded-full border border-violet-500/20 bg-gradient-to-br from-violet-500/20 to-indigo-500/20 text-violet-300 shadow-inner">
                                                <User className="h-5 w-5" />
                                            </div>
                                        </div>

                                        <div className="grid min-w-0 flex-1 items-center gap-1 sm:grid-cols-[1fr_auto] sm:gap-4 md:grid-cols-[minmax(10rem,18rem)_1fr_auto]">
                                            <div
                                                className={`text-[15px] font-semibold transition-colors sm:truncate ${isExpanded ? 'text-violet-300' : 'text-white'}`}
                                            >
                                                {session.title ||
                                                    `Session ${session.session_id.substring(0, 8)}`}
                                            </div>

                                            <div className="hidden truncate pr-4 text-sm text-slate-400 md:block">
                                                <span className="mr-2 rounded border border-white/10 bg-black/40 px-2 py-0.5 text-[11px] font-medium tracking-wider text-slate-300 uppercase">
                                                    {session.messages_count}{' '}
                                                    {session.messages_count ===
                                                    1
                                                        ? 'message'
                                                        : 'messages'}
                                                </span>
                                                {session.messages?.[
                                                    session.messages.length - 1
                                                ]?.content ||
                                                    'View conversation history...'}
                                            </div>

                                            <div className="flex items-center justify-between gap-4 text-xs font-medium whitespace-nowrap text-slate-500 sm:justify-end">
                                                <span>
                                                    {new Date(
                                                        session.created_at,
                                                    ).toLocaleDateString(
                                                        undefined,
                                                        {
                                                            month: 'short',
                                                            day: 'numeric',
                                                        },
                                                    )}
                                                </span>

                                                <div className="flex items-center gap-2">
                                                    <DeleteAction
                                                        onClick={(e) =>
                                                            handleDelete(
                                                                session.id,
                                                                e,
                                                            )
                                                        }
                                                    />
                                                    <ChevronDown
                                                        className={`h-4 w-4 transition-transform duration-300 ${isExpanded ? 'rotate-180 text-violet-400' : 'text-slate-600'}`}
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Expanded Email Body */}
                                    <AnimatePresence>
                                        {isExpanded && (
                                            <motion.div
                                                initial={{
                                                    opacity: 0,
                                                    height: 0,
                                                }}
                                                animate={{
                                                    opacity: 1,
                                                    height: 'auto',
                                                }}
                                                exit={{ opacity: 0, height: 0 }}
                                                transition={{
                                                    duration: 0.3,
                                                    ease: 'easeInOut',
                                                }}
                                                className="overflow-hidden"
                                            >
                                                <div className="border-t border-violet-500/10 px-3 pt-3 pb-4 sm:mr-6 sm:ml-16 sm:px-6 sm:pt-2 sm:pb-6">
                                                    <div className="rounded-[20px] border border-violet-500/10 bg-[#060c1a]/80 p-4 shadow-inner backdrop-blur-md sm:p-8">
                                                        <div className="mb-10 flex items-center justify-between border-b border-violet-500/10 pb-6">
                                                            <h3 className="text-xl font-bold tracking-tight text-white">
                                                                {session.title ||
                                                                    `Chat Session ${session.session_id.substring(0, 8)}`}
                                                            </h3>
                                                            <span className="rounded-lg border border-white/5 bg-white/5 px-3 py-1.5 text-sm font-medium text-slate-500">
                                                                {new Date(
                                                                    session.created_at,
                                                                ).toLocaleString()}
                                                            </span>
                                                        </div>

                                                        <div className="custom-scrollbar max-h-[60vh] space-y-10 overflow-y-auto pr-4">
                                                            {session.messages?.map(
                                                                (msg) => (
                                                                    <div
                                                                        key={
                                                                            msg.id
                                                                        }
                                                                        className="group/msg flex gap-5"
                                                                    >
                                                                        <div
                                                                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full shadow-lg ${msg.sender === 'user' ? 'bg-indigo-600' : 'bg-emerald-600'}`}
                                                                        >
                                                                            {msg.sender ===
                                                                            'user' ? (
                                                                                <User className="h-5 w-5 text-white" />
                                                                            ) : (
                                                                                <Bot className="h-5 w-5 text-white" />
                                                                            )}
                                                                        </div>
                                                                        <div className="mt-1 flex-1">
                                                                            <div className="mb-2 flex items-center gap-3">
                                                                                <span className="text-[15px] font-bold tracking-tight text-white">
                                                                                    {msg.sender ===
                                                                                    'user'
                                                                                        ? 'Guest User'
                                                                                        : 'Opticore AI Assistant'}
                                                                                </span>
                                                                                <span className="text-xs font-medium text-slate-500">
                                                                                    {new Date(
                                                                                        msg.created_at,
                                                                                    ).toLocaleTimeString(
                                                                                        [],
                                                                                        {
                                                                                            hour: '2-digit',
                                                                                            minute: '2-digit',
                                                                                        },
                                                                                    )}
                                                                                </span>
                                                                            </div>
                                                                            <div className="text-[15px] leading-relaxed whitespace-pre-wrap text-slate-300">
                                                                                {
                                                                                    msg.content
                                                                                }
                                                                            </div>
                                                                        </div>
                                                                    </div>
                                                                ),
                                                            )}

                                                            {(!session.messages ||
                                                                session.messages
                                                                    .length ===
                                                                    0) && (
                                                                <div className="rounded-2xl border border-dashed border-violet-500/20 bg-violet-500/5 py-12 text-center text-slate-500">
                                                                    No messages
                                                                    found in
                                                                    this thread.
                                                                </div>
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>
                                            </motion.div>
                                        )}
                                    </AnimatePresence>
                                </motion.div>
                            );
                        })}
                    </AnimatePresence>

                    {sessions.data.length === 0 && (
                        <div className="p-20 text-center">
                            <Mail className="mx-auto mb-6 h-16 w-16 text-violet-400/20" />
                            <h3 className="mb-2 text-xl font-bold text-white">
                                Inbox Empty
                            </h3>
                            <p className="text-sm text-slate-500">
                                No chat threads available. They will appear here
                                when users chat.
                            </p>
                        </div>
                    )}
                </div>
            </div>

            {hasPagination && (
                <div className="flex flex-wrap items-center justify-center gap-1 pt-2">
                    {sessions.links.map((link, i) => {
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
        </div>
    );
}

ChatIndex.layout = (page: ReactNode) => (
    <AdminLayout title="Chat Archive">{page}</AdminLayout>
);
