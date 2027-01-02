import { AlertTriangle, Check, Loader2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { api } from '@/lib/apiFetch';

interface StagedState {
    id: number;
    status: 'processing' | 'ready' | 'failed';
    url: string | null;
    error: string | null;
}

/**
 * Picks a thumbnail and starts its conversion at once (Content optimization), without waiting for the form's Save.
 * It reports the finished picture's id to the form (`onReady`), or null while there is none; `onBusy` tells the form
 * to hold its Save button while the picture is uploading or converting.
 */
export default function StagedThumbnailInput({
    endpoint,
    accept = 'image/*',
    id,
    label,
    onReady,
    onBusy,
    onError,
    className,
    inputClassName,
}: {
    /** The screen's staging address, e.g. /admin/blogs/covers (its GET {id} answers the status). */
    endpoint: string;
    accept?: string;
    id?: string;
    label?: string;
    onReady: (stagedId: number | null) => void;
    onBusy?: (busy: boolean) => void;
    onError?: (message: string) => void;
    className?: string;
    /** Replaces the look of the file field itself (the default suits the violet CMS forms). */
    inputClassName?: string;
}) {
    const [state, setState] = useState<
        'idle' | 'uploading' | 'processing' | 'ready' | 'failed'
    >('idle');
    const [error, setError] = useState<string | null>(null);
    const [preview, setPreview] = useState<string | null>(null);
    const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const alive = useRef(true);
    const run = useRef(0);
    const busyRef = useRef(onBusy);

    useEffect(() => {
        busyRef.current = onBusy;
    });

    useEffect(() => {
        alive.current = true;

        return () => {
            alive.current = false;
            // (removed from the page while converting: it no longer holds the form's Save)
            busyRef.current?.(false);

            if (timer.current) {
                clearTimeout(timer.current);
            }
        };
    }, []);

    const fail = (message: string) => {
        setError(message);
        setState('failed');
        onReady(null);
        onBusy?.(false);
    };

    // look again every two seconds until the picture is converted
    const watch = (stagedId: number, mine: number) => {
        timer.current = setTimeout(async () => {
            if (!alive.current || run.current !== mine) {
                return;
            }

            try {
                const { data } = await api.get<StagedState>(
                    `${endpoint}/${stagedId}`,
                );

                if (!alive.current || run.current !== mine) {
                    return;
                }

                if (data.status === 'ready') {
                    setPreview(data.url);
                    setState('ready');
                    onReady(data.id);
                    onBusy?.(false);
                } else if (data.status === 'failed') {
                    fail(data.error ?? 'The picture could not be converted.');
                } else {
                    watch(stagedId, mine);
                }
            } catch {
                if (alive.current && run.current === mine) {
                    fail('Could not check the picture. Choose it again.');
                }
            }
        }, 2000);
    };

    const upload = async (file: File) => {
        const mine = ++run.current;

        if (timer.current) {
            clearTimeout(timer.current);
        }

        setError(null);
        setPreview(null);
        setState('uploading');
        onReady(null);
        onBusy?.(true);
        const body = new FormData();
        body.append('file', file);

        try {
            const { data } = await api.post<StagedState>(endpoint, body);

            if (run.current !== mine) {
                return;
            }

            setState('processing');
            watch(data.id, mine);
        } catch (e) {
            if (run.current === mine) {
                const message =
                    (e as { responseData?: { errors?: { file?: string[] } } })
                        ?.responseData?.errors?.file?.[0] ??
                    'The file must be a picture (any format).';
                fail(message);
                onError?.(message);
            }
        }
    };

    return (
        <div className={className}>
            <input
                id={id}
                aria-label={label}
                type="file"
                accept={accept}
                disabled={state === 'uploading'}
                onChange={(e) => {
                    const file = e.target.files?.[0] ?? null;

                    if (!file) {
                        return;
                    }

                    if (file.size > 20 * 1024 * 1024) {
                        const message = `The picture is too large (${(file.size / 1024 / 1024).toFixed(1)} MB). The maximum is 20 MB.`;
                        e.target.value = '';
                        fail(message);
                        onError?.(message);

                        return;
                    }

                    void upload(file);
                }}
                className={
                    inputClassName ??
                    'block w-full rounded-lg border border-white/8 bg-white/4 px-4 py-2.5 text-sm text-zinc-400 outline-none file:mr-3 file:rounded-md file:border-0 file:bg-violet-600/80 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-violet-500'
                }
            />
            <div className="mt-2 min-h-5 text-xs" role="status">
                {(state === 'uploading' || state === 'processing') && (
                    <span className="inline-flex items-center gap-1.5 text-amber-400">
                        <Loader2 className="h-3 w-3 animate-spin" />
                        {state === 'uploading'
                            ? 'Uploading…'
                            : 'Processing… it is ready in a moment. Save once it shows Ready.'}
                    </span>
                )}
                {state === 'ready' && (
                    <span className="inline-flex items-center gap-2 text-emerald-400">
                        <Check className="h-3 w-3" /> Ready. Press Save to use
                        it.
                        {preview && (
                            <img
                                src={preview}
                                alt="New thumbnail"
                                className="h-10 w-16 rounded border border-white/10 object-cover"
                            />
                        )}
                    </span>
                )}
                {state === 'failed' && (
                    <span className="inline-flex items-center gap-1.5 text-red-400">
                        <AlertTriangle className="h-3 w-3" /> {error}
                    </span>
                )}
            </div>
        </div>
    );
}
