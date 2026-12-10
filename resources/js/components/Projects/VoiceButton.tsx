import { useRef, useState } from 'react';

/** Records a voice message and hands the audio file to the caller (COM-04). */
export default function VoiceButton({
    onRecorded,
}: {
    onRecorded: (file: File) => void;
}) {
    const [recording, setRecording] = useState(false);
    const [problem, setProblem] = useState('');
    const recorder = useRef<MediaRecorder | null>(null);

    const start = async () => {
        setProblem('');

        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                audio: true,
            });
            const chunks: Blob[] = [];
            const media = new MediaRecorder(stream);

            media.ondataavailable = (e) => chunks.push(e.data);
            media.onstop = () => {
                stream.getTracks().forEach((track) => track.stop());
                const type = media.mimeType || 'audio/webm';
                onRecorded(
                    new File(
                        chunks,
                        `voice-message.${type.includes('mp4') ? 'm4a' : 'webm'}`,
                        { type },
                    ),
                );
            };
            media.start();
            recorder.current = media;
            setRecording(true);
        } catch {
            setProblem('The microphone could not be used.');
        }
    };

    return (
        <span className="flex items-center gap-2">
            <button
                type="button"
                onClick={() => {
                    if (recording) {
                        recorder.current?.stop();
                        setRecording(false);
                    } else {
                        void start();
                    }
                }}
                className={`rounded-lg border px-3 py-1 text-xs font-bold ${recording ? 'border-red-500 text-red-500' : 'border-theme'}`}
            >
                {recording ? 'Stop recording' : 'Record voice'}
            </button>
            {problem && <span className="text-xs text-red-500">{problem}</span>}
        </span>
    );
}
