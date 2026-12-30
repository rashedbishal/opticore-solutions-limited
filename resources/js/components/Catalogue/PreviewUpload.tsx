import { useEffect, useRef, useState } from 'react';
import { api } from '@/lib/apiFetch';

interface PreviewState {
    id: number;
    status: 'processing' | 'ready' | 'failed';
    url: string | null;
    error: string | null;
}

/**
 * Uploads a picture or a short video of any format and hands back the address of the converted file
 * (Content optimization: the file is converted in the background, so this shows Processing until it is Ready).
 */
export default function PreviewUpload({
    onDone,
}: {
    onDone: (url: string) => void;
}) {
    const [state, setState] = useState<
        'idle' | 'uploading' | 'processing' | 'failed'
    >('idle');
    const [error, setError] = useState<string | null>(null);
    const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const alive = useRef(true);

    useEffect(() => {
        alive.current = true;

        return () => {
            alive.current = false;

            if (timer.current) {
                clearTimeout(timer.current);
            }
        };
    }, []);

    const fail = (message: string) => {
        setError(message);
        setState('failed');
    };

    // look again every two seconds until the file is converted
    const watch = (id: number) => {
        timer.current = setTimeout(async () => {
            if (!alive.current) {
                return;
            }

            try {
                const { data } = await api.get<PreviewState>(
                    `/admin/services/previews/${id}`,
                );

                if (!alive.current) {
                    return;
                }

                if (data.status === 'ready' && data.url) {
                    onDone(data.url);
                    setState('idle');
                } else if (data.status === 'failed') {
                    fail(data.error ?? 'The file could not be converted.');
                } else {
                    watch(id);
                }
            } catch {
                if (alive.current) {
                    fail('Could not check the file. Try again.');
                }
            }
        }, 2000);
    };

    const upload = async (file: File) => {
        setError(null);
        setState('uploading');
        const body = new FormData();
        body.append('file', file);

        try {
            const { data } = await api.post<PreviewState>(
                '/admin/services/previews',
                body,
            );
            setState('processing');
            watch(data.id);
        } catch {
            fail('Upload a picture or a video (any format).');
        }
    };

    return (
        <label className="cursor-pointer self-center text-xs whitespace-nowrap text-cyan-300">
            {state === 'uploading' && 'Uploading…'}
            {state === 'processing' && 'Processing… (it fills in when ready)'}
            {state === 'idle' && 'Upload'}
            {state === 'failed' && `Failed: ${error ?? 'try again'}`}
            <input
                type="file"
                accept="image/*,video/*"
                disabled={state === 'uploading' || state === 'processing'}
                className="sr-only"
                onChange={(e) => {
                    const file = e.target.files?.[0];

                    if (file) {
                        void upload(file);
                    }

                    e.target.value = '';
                }}
            />
        </label>
    );
}
