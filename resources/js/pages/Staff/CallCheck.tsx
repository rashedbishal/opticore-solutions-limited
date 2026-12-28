import type { ReactNode } from 'react';
import { Head, Link } from '@inertiajs/react';
import { useState } from 'react';
import { QUIET } from '@/cms-glass/buttons';
import StaffLayout from '@/components/Layout/StaffLayout';
import useEchoReady from '@/hooks/useEchoReady';

type Result = { label: string; ok: boolean | null; note: string };

/** Tries each thing a call needs, so a problem shows up before a real call (INT-04). */
async function check(): Promise<Result[]> {
    const results: Result[] = [];
    const add = (label: string, ok: boolean, note: string) =>
        results.push({ label, ok, note });

    add(
        'Secure page',
        window.isSecureContext,
        window.isSecureContext
            ? 'Calls can use the microphone here.'
            : 'Calls only work on a secure (https) address.',
    );

    try {
        const mic = await navigator.mediaDevices.getUserMedia({ audio: true });
        mic.getTracks().forEach((t) => t.stop());
        add('Microphone', true, 'Allowed and working.');
    } catch {
        add(
            'Microphone',
            false,
            'Blocked or not found. Allow it in the browser.',
        );
    }

    try {
        const cam = await navigator.mediaDevices.getUserMedia({ video: true });
        cam.getTracks().forEach((t) => t.stop());
        add('Camera', true, 'Allowed and working.');
    } catch {
        add('Camera', false, 'Blocked or not found. Voice calls still work.');
    }

    add(
        'Screen sharing',
        typeof navigator.mediaDevices?.getDisplayMedia === 'function',
        typeof navigator.mediaDevices?.getDisplayMedia === 'function'
            ? 'This browser can share a screen.'
            : 'This browser cannot share a screen.',
    );

    // Can this network find its public address? Without it, calls to people outside the office fail.
    const direct = await new Promise<boolean>((resolve) => {
        const peer = new RTCPeerConnection({
            iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
        });
        const timer = window.setTimeout(() => {
            peer.close();
            resolve(false);
        }, 6000);

        peer.createDataChannel('check');
        peer.onicecandidate = (e) => {
            if (e.candidate?.candidate.includes(' srflx ')) {
                window.clearTimeout(timer);
                peer.close();
                resolve(true);
            }
        };
        void peer
            .createOffer()
            .then((offer) => peer.setLocalDescription(offer));
    });

    add(
        'Reaching people outside this network',
        direct,
        direct
            ? 'This network can connect calls directly.'
            : 'This network may block calls to people elsewhere. Calls inside the same office still work.',
    );

    return results;
}

export default function CallCheck() {
    const [results, setResults] = useState<Result[] | null>(null);
    const [busy, setBusy] = useState(false);
    const live = useEchoReady();

    return (
        <>
            <Head title="Call check" />
            <h1 className="text-3xl font-black">Call check</h1>
            <p className="mt-1 text-sm text-theme-muted">
                Try this on each computer before you rely on calls.
            </p>
            <div className="neo-panel mt-6 rounded-2xl p-6">
                <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                        setBusy(true);
                        setResults(await check());
                        setBusy(false);
                    }}
                    className="rounded-xl bg-foreground px-5 py-2 text-xs font-black tracking-widest text-background uppercase disabled:opacity-50"
                >
                    {busy ? 'Checking…' : 'Run the check'}
                </button>
                {results && (
                    <ul className="mt-6 space-y-2 text-sm">
                        {results && (
                            <li>
                                <strong>
                                    {live ? '✓' : '✗'} Live connection:
                                </strong>{' '}
                                {live
                                    ? 'connected, so a call will ring.'
                                    : 'not connected, so calls will not ring. Tell the developer.'}
                            </li>
                        )}
                        {results?.map((r) => (
                            <li key={r.label}>
                                <strong>
                                    {r.ok ? '✓' : '✗'} {r.label}:
                                </strong>{' '}
                                {r.note}
                            </li>
                        ))}
                    </ul>
                )}
            </div>
            <Link href="/staff/chat" className={`${QUIET} mt-6`}>
                ← Back to chat
            </Link>
        </>
    );
}

CallCheck.layout = (page: ReactNode) => <StaffLayout>{page}</StaffLayout>;
