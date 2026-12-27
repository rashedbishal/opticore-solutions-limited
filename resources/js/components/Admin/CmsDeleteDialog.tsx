import { Trash2, Undo2 } from 'lucide-react';
import useEscapeKey from '@/hooks/useEscapeKey';
import CmsModal from './CmsModal';

interface Props {
    open: boolean;
    /** what is deleted, shown in the question */
    name?: string;
    message?: string;
    onConfirm: () => void;
    onCancel: () => void;
}

/** "Are you sure?" before something is deleted: the CMS glass modal, with round icon-only Cancel and Delete. */
export function CmsDeleteDialog({
    open,
    name,
    message = 'This action cannot be undone.',
    onConfirm,
    onCancel,
}: Props) {
    useEscapeKey(onCancel, open);

    return (
        <CmsModal
            open={open}
            onClose={onCancel}
            label="Confirm deletion"
            className="max-w-sm"
            z="z-[200]"
        >
            <div className="flex items-start gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#ff383c]/15 text-[#ff383c]">
                    <Trash2 className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1 pt-0.5">
                    <h2 className="text-lg font-bold wrap-anywhere text-white">
                        {name ? `Delete “${name}”?` : 'Delete this?'}
                    </h2>
                    <p className="mt-1 text-sm text-[#3a3f55]">{message}</p>
                </div>
            </div>

            <div className="mt-6 flex justify-end gap-3 border-t border-violet-500/10 pt-4">
                <button
                    type="button"
                    data-icon
                    aria-label="Cancel"
                    title="Cancel"
                    onClick={onCancel}
                    className="inline-flex h-11 w-11 items-center justify-center text-zinc-300"
                >
                    <Undo2 className="h-5 w-5" />
                </button>
                <button
                    type="button"
                    data-icon
                    aria-label="Delete"
                    title="Delete"
                    onClick={onConfirm}
                    className="inline-flex h-11 w-11 items-center justify-center bg-gradient-to-br from-red-600 to-rose-500 text-white"
                >
                    <Trash2 className="h-5 w-5" />
                </button>
            </div>
        </CmsModal>
    );
}
