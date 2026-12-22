import type { ReactNode } from 'react';
import { X } from 'lucide-react';
import CmsModal from '@/components/Admin/CmsModal';

/**
 * The frame every Add / Edit form modal shares: the CMS modal with a title and a round close button. The form
 * goes inside as children (it is mounted fresh each time the modal opens, so it always starts from its own data).
 */
export default function FormModal({
    open,
    onClose,
    title,
    width = 'max-w-2xl',
    children,
}: {
    open: boolean;
    onClose: () => void;
    title: string;
    /** a Tailwind max-w class */
    width?: string;
    children: ReactNode;
}) {
    return (
        <CmsModal
            open={open}
            onClose={onClose}
            label={title}
            className={`${width} max-h-[90vh] overflow-y-auto`}
        >
            <div className="mb-6 flex items-center justify-between">
                <h2 className="text-xl font-bold text-white">{title}</h2>
                <button
                    type="button"
                    data-icon
                    aria-label="Close"
                    title="Close"
                    onClick={onClose}
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center text-zinc-400"
                >
                    <X className="h-4 w-4" />
                </button>
            </div>
            {children}
        </CmsModal>
    );
}
