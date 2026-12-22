import { AlertTriangle, Check } from 'lucide-react';
import useEscapeKey from '@/hooks/useEscapeKey';
import CmsModal from './CmsModal';

interface Props {
    messages: string[];
    onClose: () => void;
}

/** What went wrong in a form: the CMS glass modal, with one round icon-only button to dismiss it. */
export function CmsErrorDialog({ messages, onClose }: Props) {
    useEscapeKey(onClose, messages.length > 0);

    return (
        <CmsModal
            open={messages.length > 0}
            onClose={onClose}
            label="Validation failed"
            className="max-w-sm"
            z="z-[200]"
        >
            <div className="flex items-start gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-amber-500/15 text-amber-600">
                    <AlertTriangle className="h-5 w-5" />
                </div>
                <div className="flex-1 pt-0.5">
                    <h2 className="text-lg font-bold text-white">
                        Check the form
                    </h2>
                    <ul className="mt-2 space-y-1">
                        {messages.map((msg, i) => (
                            <li key={i} className="text-sm text-[#3a3f55]">
                                • {msg}
                            </li>
                        ))}
                    </ul>
                </div>
            </div>

            <div className="mt-6 flex justify-end border-t border-violet-500/10 pt-4">
                <button
                    type="button"
                    data-icon
                    aria-label="Dismiss"
                    title="Dismiss"
                    onClick={onClose}
                    className="inline-flex h-11 w-11 items-center justify-center bg-gradient-to-br from-violet-600 to-cyan-500 text-white"
                >
                    <Check className="h-5 w-5" />
                </button>
            </div>
        </CmsModal>
    );
}
