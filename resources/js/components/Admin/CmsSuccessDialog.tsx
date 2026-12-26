import { Check, CheckCircle } from 'lucide-react';
import useEscapeKey from '@/hooks/useEscapeKey';
import CmsModal from './CmsModal';

interface Props {
    message: string;
    onClose: () => void;
}

/** Something was done: the CMS glass modal, with one round icon-only button to dismiss it. */
export function CmsSuccessDialog({ message, onClose }: Props) {
    useEscapeKey(onClose, Boolean(message));

    return (
        <CmsModal
            open={Boolean(message)}
            onClose={onClose}
            label="Done"
            className="max-w-sm"
            z="z-[200]"
        >
            <div className="flex items-start gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-700">
                    <CheckCircle className="h-5 w-5" />
                </div>
                <div className="flex-1 pt-0.5">
                    <h2 className="text-lg font-bold text-white">Success</h2>
                    <p className="mt-1 text-sm text-[#3a3f55]">{message}</p>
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
