import { useState } from 'react';
import { api } from '@/lib/apiFetch';

/**
 * Uploads a picture or short video and hands back its address.
 */
export default function PreviewUpload({
    onDone,
}: {
    onDone: (url: string) => void;
}) {
    const [state, setState] = useState<'idle' | 'busy' | 'failed'>('idle');

    const upload = async (file: File) => {
        setState('busy');
        const body = new FormData();
        body.append('file', file);

        try {
            const { data } = await api.post<{ url: string }>(
                '/admin/services/previews',
                body,
            );
            onDone(data.url);
            setState('idle');
        } catch {
            setState('failed');
        }
    };

    return (
        <label className="cursor-pointer self-center text-xs whitespace-nowrap text-cyan-300">
            {state === 'busy' && 'Uploading…'}
            {state === 'idle' && 'Upload'}
            {state === 'failed' && 'Failed: image or video, up to 20 MB'}
            <input
                type="file"
                accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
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
