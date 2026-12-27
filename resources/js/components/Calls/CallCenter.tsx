import { usePage } from '@inertiajs/react';
import { useEcho } from '@laravel/echo-react';
import { X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import useEchoReady from '@/hooks/useEchoReady';

export interface StartCall {
    people: { id: number; name: string }[];
    video: boolean;
}

/** Ask the call window, which sits in the portal layout, to ring people. */
export const startCall = (detail: StartCall) =>
    window.dispatchEvent(new CustomEvent<StartCall>('staff-call', { detail }));

interface Signal {
    call: number;
    type: 'ring' | 'offer' | 'answer' | 'ice' | 'left' | 'end';
    video: boolean;
    from: number;
    name: string;
    data: (RTCSessionDescriptionInit & RTCIceCandidateInit) | null;
}

interface Current {
    id: number;
    title: string;
    video: boolean;
    state: 'incoming' | 'calling' | 'connected';
}

interface Remote {
    id: number;
    name: string;
    stream: MediaStream;
}

// Public address discovery only. There is no relay server (INT-04), so calls
// between some networks will not connect.
const ICE: RTCConfiguration = {
    iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
};

const send = async (url: string, body: unknown) => {
    const response = await fetch(url, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            'X-CSRF-TOKEN':
                document.querySelector<HTMLMetaElement>(
                    'meta[name="csrf-token"]',
                )?.content ?? '',
            'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify(body),
    });

    if (!response.ok) {
        throw new Error(`Request failed: ${response.status}`);
    }

    return response.json();
};

function Listener({
    adminId,
    onSignal,
}: {
    adminId: number;
    onSignal: (signal: { signal: Signal }) => void;
}) {
    useEcho(`staff.calls.${adminId}`, 'StaffCallSignal', onSignal);

    return null;
}

function RemoteView({ remote, video }: { remote: Remote; video: boolean }) {
    const element = useRef<HTMLVideoElement>(null);

    useEffect(() => {
        if (element.current) {
            element.current.srcObject = remote.stream;
        }
    }, [remote.stream]);

    return (
        <figure>
            <video
                ref={element}
                autoPlay
                playsInline
                className={
                    video
                        ? 'aspect-video w-full rounded-lg bg-black object-cover'
                        : 'h-0 w-0'
                }
            />
            <figcaption className="mt-1 truncate text-xs text-zinc-400">
                {remote.name}
            </figcaption>
        </figure>
    );
}

export default function CallCenter() {
    const adminId = Number(usePage().props.staffAdminId ?? 0);
    const echoReady = useEchoReady();
    const [call, setCall] = useState<Current | null>(null);
    const [remotes, setRemotes] = useState<Remote[]>([]);
    const [problem, setProblem] = useState('');
    const [sharing, setSharing] = useState(false);
    const live = useRef<Current | null>(null);
    // One connection to each other person in the call.
    const peers = useRef(new Map<number, RTCPeerConnection>());
    const waiting = useRef(new Map<number, RTCIceCandidateInit[]>());
    const local = useRef<MediaStream | null>(null);
    const screen = useRef<MediaStream | null>(null);
    const mine = useRef<HTMLVideoElement>(null);

    const update = (next: Current | null) => {
        live.current = next;
        setCall(next);
    };

    const drop = (person: number) => {
        peers.current.get(person)?.close();
        peers.current.delete(person);
        waiting.current.delete(person);
        setRemotes((all) => all.filter((r) => r.id !== person));
    };

    const cleanUp = () => {
        peers.current.forEach((connection) => connection.close());
        peers.current.clear();
        waiting.current.clear();
        [local, screen].forEach((stream) => {
            stream.current?.getTracks().forEach((track) => track.stop());
            stream.current = null;
        });
        setRemotes([]);
        setSharing(false);
        update(null);
    };

    const signal = (to: number, type: Signal['type'], data: unknown) =>
        send(`/staff/calls/${live.current?.id}/signal`, {
            to,
            type,
            data,
        }).catch(() => setProblem('The call server could not be reached.'));

    const leave = (id: number) =>
        send(`/staff/calls/${id}/leave`, {}).catch(() => {});

    const hangUp = () => {
        if (live.current) {
            void leave(live.current.id);
        }

        cleanUp();
    };

    const openMedia = async (video: boolean) => {
        local.current = await navigator.mediaDevices.getUserMedia({
            audio: true,
            video,
        });

        if (mine.current) {
            mine.current.srcObject = local.current;
        }
    };

    const connectTo = (person: number, name: string) => {
        const connection = new RTCPeerConnection(ICE);
        const stream = local.current as MediaStream;
        const shared = screen.current?.getVideoTracks()[0];

        stream.getTracks().forEach((track) =>
            // Someone joining during a screen share sees the screen too.
            connection.addTrack(
                track.kind === 'video' && shared ? shared : track,
                stream,
            ),
        );
        connection.onicecandidate = (e) => {
            if (e.candidate) {
                void signal(person, 'ice', e.candidate.toJSON());
            }
        };
        connection.ontrack = (e) =>
            setRemotes((all) => [
                ...all.filter((r) => r.id !== person),
                { id: person, name, stream: e.streams[0] },
            ]);
        connection.onconnectionstatechange = () => {
            if (connection.connectionState === 'failed') {
                setProblem(
                    `Could not connect to ${name}. Try another network.`,
                );
                drop(person);
            }
        };
        peers.current.set(person, connection);

        return connection;
    };

    const addWaiting = async (person: number) => {
        const connection = peers.current.get(person);

        for (const candidate of waiting.current.get(person) ?? []) {
            await connection?.addIceCandidate(candidate);
        }

        waiting.current.delete(person);
    };

    const ring = async ({ people, video }: StartCall) => {
        if (live.current || people.length === 0) {
            return;
        }

        setProblem('');

        try {
            await openMedia(video);
            const { id } = await send('/staff/calls', {
                employee_ids: people.map((p) => p.id),
                video,
            });
            update({
                id,
                title: people.map((p) => p.name).join(', '),
                video,
                state: 'calling',
            });
        } catch {
            setProblem('The call could not start. Check your microphone.');
            cleanUp();
        }
    };

    const accept = async () => {
        const current = live.current;

        if (!current) {
            return;
        }

        try {
            await openMedia(current.video);
            update({ ...current, state: 'connected' });
            const { peers: others } = await send(
                `/staff/calls/${current.id}/join`,
                {},
            );

            // The newcomer offers to everyone already there.
            for (const person of others as { id: number; name: string }[]) {
                const connection = connectTo(person.id, person.name);
                const description = await connection.createOffer();
                await connection.setLocalDescription(description);
                await signal(person.id, 'offer', description);
            }
        } catch {
            setProblem('The call could not be answered.');
            hangUp();
        }
    };

    const receive = async ({ signal: message }: { signal: Signal }) => {
        const current = live.current;
        const { from, data } = message;

        if (message.type === 'ring') {
            if (current) {
                // Already talking: this one is declined.
                void leave(message.call);

                return;
            }

            update({
                id: message.call,
                title: message.name,
                video: message.video,
                state: 'incoming',
            });

            return;
        }

        if (!current || current.id !== message.call) {
            return;
        }

        if (message.type === 'end') {
            cleanUp();
        } else if (message.type === 'left') {
            drop(from);
        } else if (message.type === 'offer' && data && local.current) {
            const connection = connectTo(from, message.name);
            update({ ...current, state: 'connected' });
            await connection.setRemoteDescription(data);
            await addWaiting(from);
            const description = await connection.createAnswer();
            await connection.setLocalDescription(description);
            await signal(from, 'answer', description);
        } else if (message.type === 'answer' && data) {
            await peers.current.get(from)?.setRemoteDescription(data);
            await addWaiting(from);
        } else if (message.type === 'ice' && data) {
            const connection = peers.current.get(from);

            if (connection?.remoteDescription) {
                await connection.addIceCandidate(data);
            } else {
                // A candidate can overtake the offer it belongs to.
                waiting.current.set(from, [
                    ...(waiting.current.get(from) ?? []),
                    data,
                ]);
            }
        }
    };

    const showTrack = (track: MediaStreamTrack | null) =>
        Promise.all(
            [...peers.current.values()].map((connection) =>
                connection
                    .getSenders()
                    .find((s) => s.track?.kind === 'video')
                    ?.replaceTrack(track),
            ),
        );

    const stopSharing = async () => {
        screen.current?.getTracks().forEach((track) => track.stop());
        screen.current = null;
        await showTrack(local.current?.getVideoTracks()[0] ?? null);
        setSharing(false);
    };

    const share = async () => {
        if (sharing) {
            await stopSharing();

            return;
        }

        try {
            screen.current = await navigator.mediaDevices.getDisplayMedia({
                video: true,
            });
            const track = screen.current.getVideoTracks()[0];
            track.onended = () => void stopSharing();
            await showTrack(track);
            setSharing(true);
        } catch {
            // The person closed the picker.
        }
    };

    // The latest functions, for listeners that are registered once.
    const handlers = useRef({ ring, receive, hangUp });

    useEffect(() => {
        handlers.current = { ring, receive, hangUp };
    });

    useEffect(() => {
        const onStart = (e: Event) =>
            void handlers.current.ring((e as CustomEvent<StartCall>).detail);

        window.addEventListener('staff-call', onStart);

        return () => window.removeEventListener('staff-call', onStart);
    }, []);

    // Nobody answered.
    useEffect(() => {
        if (!call || call.state === 'connected') {
            return;
        }

        const timer = window.setTimeout(
            () => handlers.current.hangUp(),
            45_000,
        );

        return () => window.clearTimeout(timer);
    }, [call]);

    const button =
        'inline-flex h-11 flex-1 items-center justify-center rounded-xl px-4 text-sm font-semibold whitespace-nowrap';

    return (
        <>
            {echoReady && adminId > 0 && (
                <Listener
                    adminId={adminId}
                    onSignal={(payload) =>
                        void handlers.current.receive(payload)
                    }
                />
            )}
            {problem && !call && (
                <div className="fixed right-4 bottom-4 left-4 z-50 sm:left-auto sm:w-88">
                    <div
                        role="alert"
                        data-gl-keep
                        className="flex items-start gap-2 rounded-2xl border bg-[#060c1a] py-2 pr-2 pl-4 text-sm"
                    >
                        <span className="flex-1 py-2">{problem}</span>
                        <button
                            type="button"
                            data-plain
                            aria-label="Close message"
                            onClick={() => setProblem('')}
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
                        >
                            <X className="h-4 w-4" />
                        </button>
                    </div>
                </div>
            )}
            <div
                role="dialog"
                aria-label="Call"
                hidden={!call}
                className="fixed right-4 bottom-4 left-4 z-50 max-h-[calc(100dvh-2rem)] space-y-3 overflow-y-auto overscroll-contain rounded-2xl border bg-[#060c1a] p-4 text-sm text-white sm:left-auto sm:w-88"
            >
                <p aria-live="assertive" className="text-base font-semibold">
                    {call?.state === 'incoming' &&
                        `${call.title} is calling (${call.video ? 'video' : 'voice'})`}
                    {call?.state === 'calling' && `Calling ${call.title}…`}
                    {call?.state === 'connected' &&
                        `In a call (${remotes.length + 1} people)`}
                </p>
                {problem && call && (
                    <p role="alert" className="text-sm text-red-400">
                        {problem}
                    </p>
                )}
                <div
                    className={
                        remotes.length > 1 ? 'grid grid-cols-2 gap-2' : ''
                    }
                >
                    {remotes.map((remote) => (
                        <RemoteView
                            key={remote.id}
                            remote={remote}
                            video={call?.video ?? false}
                        />
                    ))}
                </div>
                <video
                    ref={mine}
                    autoPlay
                    playsInline
                    muted
                    className={
                        call?.video
                            ? 'aspect-video w-24 rounded-lg bg-black object-cover'
                            : 'hidden'
                    }
                />
                <div className="flex flex-wrap gap-2">
                    {call?.state === 'connected' && call.video && (
                        <button
                            type="button"
                            onClick={() => void share()}
                            className={button}
                        >
                            {sharing ? 'Stop sharing' : 'Share screen'}
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={hangUp}
                        className={`${button} bg-gradient-to-r from-red-600 to-red-500 text-white`}
                    >
                        {call?.state === 'incoming' ? 'Decline' : 'End'}
                    </button>
                    {call?.state === 'incoming' && (
                        <button
                            type="button"
                            onClick={() => void accept()}
                            className={`${button} bg-gradient-to-r from-violet-600 to-cyan-500 text-white`}
                        >
                            Answer
                        </button>
                    )}
                </div>
            </div>
        </>
    );
}
