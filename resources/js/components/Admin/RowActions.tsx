import type { MouseEvent } from 'react';
import { Link } from '@inertiajs/react';
import { Edit, Eye, Trash2 } from 'lucide-react';

/**
 * Icon-only actions for a table row: round glass buttons (labelled for screen readers and as a tooltip). One look
 * for every CMS table: Edit and View are neutral, Delete is Apple's system red.
 */
const ROUND =
    'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full px-0 py-0';

export function EditAction({
    href,
    onClick,
    label = 'Edit',
}: {
    href?: string;
    onClick?: (e: MouseEvent<HTMLButtonElement>) => void;
    label?: string;
}) {
    if (!href) {
        return (
            <button
                type="button"
                data-icon
                aria-label={label}
                title={label}
                onClick={onClick}
                className={ROUND}
            >
                <Edit className="h-4 w-4" />
            </button>
        );
    }

    return (
        <Link
            href={href}
            data-icon
            aria-label={label}
            title={label}
            className={ROUND}
        >
            <Edit className="h-4 w-4" />
        </Link>
    );
}

export function ViewAction({
    href,
    label = 'View',
}: {
    href: string;
    label?: string;
}) {
    return (
        <Link
            href={href}
            data-icon
            aria-label={label}
            title={label}
            className={ROUND}
        >
            <Eye className="h-4 w-4" />
        </Link>
    );
}

export function DeleteAction({
    onClick,
    label = 'Delete',
    disabled = false,
    hint,
}: {
    onClick: (e: MouseEvent<HTMLButtonElement>) => void;
    label?: string;
    disabled?: boolean;
    /** a tooltip that replaces the label (for example why it is disabled) */
    hint?: string;
}) {
    return (
        <button
            type="button"
            data-icon
            data-tone="danger"
            aria-label={label}
            title={hint || label}
            disabled={disabled}
            onClick={onClick}
            className={`${ROUND} ml-2 disabled:cursor-not-allowed disabled:opacity-30`}
        >
            <Trash2 className="h-4 w-4" />
        </button>
    );
}
