import type { RoomMessage } from '@/components/Projects/RoomPanel';
import type { ReactNode } from 'react';
import { Head, Link, usePoll } from '@inertiajs/react';
import StaffLayout from '@/components/Layout/StaffLayout';
import RoomPanel from '@/components/Projects/RoomPanel';

interface Props {
    rooms: { id: string; name: string }[];
    selected: string | null;
    messages: RoomMessage[];
    sub_projects: { id: string; name: string }[];
}

export default function Rooms({
    rooms,
    selected,
    messages,
    sub_projects,
}: Props) {
    usePoll(30000, { only: ['messages'] });

    return (
        <>
            <Head title="Project rooms" />
            <h1 className="text-3xl font-black">Project rooms</h1>
            {rooms.length === 0 && (
                <p className="mt-4 text-sm text-theme-muted">
                    You are not in any project room yet.
                </p>
            )}
            {/* the wide column: the rooms beside the open room */}
            <div className="portal-chat">
                <ul className="neo-panel mt-4 flex flex-wrap gap-2 rounded-2xl p-4 text-sm">
                    {rooms.map((r) => (
                        <li key={r.id}>
                            <Link
                                href={`/staff/rooms/${r.id}`}
                                className={`max-w-full rounded-2xl border border-theme px-4 py-1.5 wrap-anywhere whitespace-normal! ${selected === r.id ? 'bg-foreground text-background' : ''}`}
                            >
                                {r.name}
                            </Link>
                        </li>
                    ))}
                </ul>
                {selected ? (
                    <div className="mt-6">
                        <RoomPanel
                            key={selected}
                            staff
                            messages={messages}
                            threads={sub_projects}
                            postUrl={`/staff/rooms/${selected}`}
                            fileUrl={(id) => `/staff/rooms/files/${id}`}
                        />
                    </div>
                ) : (
                    rooms.length > 0 && (
                        <p className="neo-panel mt-6 rounded-2xl p-8 text-center text-sm text-theme-muted">
                            Pick a room.
                        </p>
                    )
                )}
            </div>
        </>
    );
}

Rooms.layout = (page: ReactNode) => <StaffLayout>{page}</StaffLayout>;
