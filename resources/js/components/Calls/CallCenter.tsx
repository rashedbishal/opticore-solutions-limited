import { usePage } from '@inertiajs/react';
import { useEcho } from '@laravel/echo-react';
import { useEffect, useRef, useState } from 'react';
import useEchoReady from '@/hooks/useEchoReady';

export interface StartCall {
    employeeId: number;
    name: string;
    video: boolean;
}

/** Ask the call window, which sits in the portal layout, to ring someone. */
export const startCall = (detail: StartCall) =>
    window.dispatchEvent(new CustomEvent<StartCall>('staff-call', { detail }));

interface Signal {
    call: number;
    type: 'offer' | 'answer' | 'ice' | 'end';
    video: boolean;
    from: string;
    data: (RTCSessionDescriptionInit & RTCIceCandidateInit) | null;
}

interface Current {
    id: number;
    name: string;
    video: boolean;
    state: 'incoming' | 'calling' | 'connected';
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

export default function CallCenter() {
    const adminId = Number(usePage().props.staffAdminId ?? 0);
    const echoReady = useEchoReady();
    const [call, setCall] = useState<Current | null>(null);
    const [problem, setProblem] = useState('');
    const [sharing, setSharing] = useState(false);
    const live = useRef<Current | null>(null);
    const peer = useRef<RTCPeerConnection | null>(null);
    const local = useRef<MediaStream | null>(null);
    const screen = useRef<MediaStream | null>(null);
    const offer = useRef<RTCSessionDescriptionInit | null>(null);
    const waiting = useRef<RTCIceCandidateInit[]>([]);
    const mine = useRef<HTMLVideoElement>(null);
    const theirs = useRef<HTMLVideoElement>(null);

    const update = (next: Current | null) => {
        live.current = next;
        setCall(next);
    };

    const cleanUp = () => {
        peer.current?.close();
        peer.current = null;
        [local, screen].forEach((stream) => {
            stream.current?.getTracks().forEach((track) => track.stop());
            stream.current = null;
        });
        offer.current = null;
        waiting.current = [];
        setSharing(false);
        update(null);
    };

    const signal = (id: number, type: Signal['type'], data?: unknown) =>
        send(`/staff/calls/${id}/signal`, { type, data }).catch(() =>
            setProblem('The call server could not be reached.'),
        );

    const hangUp = () => {
        if (live.current) {
            void signal(live.current.id, 'end');
        }

        cleanUp();
    };

    const connect = async (id: number, video: boolean) => {
        local.current = await navigator.mediaDevices.getUserMedia({
            audio: true,
            video,
        });
        const connection = new RTCPeerConnection(ICE);

        local.current
            .getTracks()
            .forEach((track) =>
                connection.addTrack(track, local.current as MediaStream),
            );
        connection.onicecandidate = (e) => {
            if (e.candidate) {
                void signal(id, 'ice', e.candidate.toJSON());
            }
        };
        connection.ontrack = (e) => {
            if (theirs.current) {
                theirs.current.srcObject = e.streams[0];
            }
        };
        connection.onconnectionstatechange = () => {
            if (connection.connectionState === 'failed') {
                setProblem(
                    'The two networks could not connect. Try another network.',
                );
                hangUp();
            }
        };
        peer.current = connection;

        if (mine.current) {
            mine.current.srcObject = local.current;
        }

        return connection;
    };

    const addWaiting = async () => {
        for (const candidate of waiting.current.splice(0)) {
            await peer.current?.addIceCandidate(candidate);
        }
    };

    const ring = async ({ employeeId, name, video }: StartCall) => {
        if (live.current) {
            return;
        }

        setProblem('');

        try {
            const { id } = await send('/staff/calls', {
                employee_id: employeeId,
                video,
            });
            update({ id, name, video, state: 'calling' });
            const connection = await connect(id, video);
            const description = await connection.createOffer();
            await connection.setLocalDescription(description);
            await signal(id, 'offer', description);
        } catch {
            setProblem('The call could not start. Check your microphone.');
            hangUp();
        }
    };

    const accept = async () => {
        const current = live.current;

        if (!current || !offer.current) {
            return;
        }

        try {
            update({ ...current, state: 'connected' });
            const connection = await connect(current.id, current.video);
            await connection.setRemoteDescription(offer.current);
            await addWaiting();
            const description = await connection.createAnswer();
            await connection.setLocalDescription(description);
            await signal(current.id, 'answer', description);
        } catch {
            setProblem('The call could not be answered.');
            hangUp();
        }
    };

    const receive = async ({ signal: message }: { signal: Signal }) => {
        const current = live.current;

        if (message.type === 'offer') {
            if (current) {
                // Already talking: the other person sees the call end.
                void signal(message.call, 'end');

                return;
            }

            offer.current = message.data;
            update({
                id: message.call,
                name: message.from,
                video: message.video,
                state: 'incoming',
            });

            return;
        }

        if (!current || current.id !== message.call) {
            // A candidate can overtake the offer it belongs to.
            if (message.type === 'ice' && message.data) {
                waiting.current.push(message.data);
            }

            return;
        }

        if (message.type === 'end') {
            cleanUp();
        } else if (message.type === 'answer' && message.data) {
            await peer.current?.setRemoteDescription(message.data);
            await addWaiting();
            update({ ...current, state: 'connected' });
        } else if (message.type === 'ice' && message.data) {
            if (peer.current?.remoteDescription) {
                await peer.current.addIceCandidate(message.data);
            } else {
                waiting.current.push(message.data);
            }
        }
    };

    const share = async () => {
        const sender = peer.current
            ?.getSenders()
            .find((s) => s.track?.kind === 'video');

        if (!sender) {
            return;
        }

        const camera = local.current?.getVideoTracks()[0] ?? null;

        if (sharing) {
            screen.current?.getTracks().forEach((track) => track.stop());
            screen.current = null;
            await sender.replaceTrack(camera);
            setSharing(false);

            return;
        }

        try {
            screen.current = await navigator.mediaDevices.getDisplayMedia({
                video: true,
            });
            const track = screen.current.getVideoTracks()[0];
            track.onended = () => {
                void sender.replaceTrack(camera);
                setSharing(false);
            };
            await sender.replaceTrack(track);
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

    const button = 'rounded-lg px-4 py-2 text-xs font-bold';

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
                <p
                    role="alert"
                    className="fixed right-4 bottom-4 z-50 rounded-xl bg-red-600 px-4 py-2 text-xs text-white"
                >
                    {problem}{' '}
                    <button type="button" onClick={() => setProblem('')}>
                        ×
                    </button>
                </p>
            )}
            <div
                role="dialog"
                aria-label="Call"
                hidden={!call}
                className="fixed right-4 bottom-4 z-50 w-72 space-y-2 rounded-2xl bg-zinc-900 p-4 text-sm text-white shadow-2xl"
            >
                <p className="font-bold">
                    {call?.state === 'incoming' &&
                        `${call.name} is calling (${call.video ? 'video' : 'voice'})`}
                    {call?.state === 'calling' && `Calling ${call.name}…`}
                    {call?.state === 'connected' &&
                        `In a call with ${call.name}`}
                </p>
                <video
                    ref={theirs}
                    autoPlay
                    playsInline
                    className={call?.video ? 'w-full rounded-lg' : 'h-0 w-0'}
                />
                <video
                    ref={mine}
                    autoPlay
                    playsInline
                    muted
                    className={call?.video ? 'w-24 rounded-lg' : 'hidden'}
                />
                <div className="flex flex-wrap gap-2">
                    {call?.state === 'incoming' && (
                        <button
                            type="button"
                            onClick={() => void accept()}
                            className={`${button} bg-emerald-600`}
                        >
                            Answer
                        </button>
                    )}
                    {call?.state === 'connected' && call.video && (
                        <button
                            type="button"
                            onClick={() => void share()}
                            className={`${button} bg-zinc-700`}
                        >
                            {sharing ? 'Stop sharing' : 'Share screen'}
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={hangUp}
                        className={`${button} bg-red-600`}
                    >
                        {call?.state === 'incoming' ? 'Decline' : 'End'}
                    </button>
                </div>
            </div>
        </>
    );
}
