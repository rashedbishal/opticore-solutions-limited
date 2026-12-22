import type { MouseEvent } from 'react';
import { Link } from '@inertiajs/react';
import { Check, Edit, Eye, Loader2, Plus, Trash2, Undo2 } from 'lucide-react';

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

/**
 * The "add" button above a table or form: only a plus, as a round glass button in the CMS's base blue.
 * Give it a `href` to link somewhere, or an `onClick` / `type="submit"` to act.
 */
export function AddAction({
    href,
    onClick,
    label,
    type = 'button',
    disabled = false,
}: {
    href?: string;
    onClick?: (e: MouseEvent<HTMLButtonElement>) => void;
    label: string;
    type?: 'button' | 'submit';
    disabled?: boolean;
}) {
    const cls =
        'inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full px-0 py-0 text-[#007aff] disabled:opacity-50';

    if (href) {
        return (
            <Link
                href={href}
                data-icon
                data-tone="accent"
                aria-label={label}
                title={label}
                className={cls}
            >
                <Plus className="h-5 w-5" strokeWidth={2.5} />
            </Link>
        );
    }

    return (
        <button
            type={type}
            data-icon
            data-tone="accent"
            aria-label={label}
            title={label}
            disabled={disabled}
            onClick={onClick}
            className={cls}
        >
            <Plus className="h-5 w-5" strokeWidth={2.5} />
        </button>
    );
}

const BIG =
    'inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full px-0 py-0';

/** Save / update / create: a round blue glass check, with a spinner while it works. */
export function SaveAction({
    label = 'Save',
    type = 'submit',
    onClick,
    disabled = false,
    processing = false,
}: {
    label?: string;
    type?: 'button' | 'submit';
    onClick?: (e: MouseEvent<HTMLButtonElement>) => void;
    disabled?: boolean;
    processing?: boolean;
}) {
    return (
        <button
            type={type}
            data-icon
            data-tone="accent"
            aria-label={label}
            title={label}
            disabled={disabled || processing}
            onClick={onClick}
            className={`${BIG} bg-gradient-to-br from-violet-600 to-cyan-500 text-white disabled:opacity-50`}
        >
            {processing ? (
                <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
                <Check className="h-5 w-5" />
            )}
        </button>
    );
}

/** Cancel / back out: a round neutral glass undo arrow, as a link or a button. */
export function CancelAction({
    href,
    onClick,
    label = 'Cancel',
    disabled = false,
}: {
    href?: string;
    onClick?: (e: MouseEvent<HTMLButtonElement>) => void;
    label?: string;
    disabled?: boolean;
}) {
    if (href) {
        return (
            <Link
                href={href}
                data-icon
                aria-label={label}
                title={label}
                className={BIG}
            >
                <Undo2 className="h-5 w-5" />
            </Link>
        );
    }

    return (
        <button
            type="button"
            data-icon
            aria-label={label}
            title={label}
            disabled={disabled}
            onClick={onClick}
            className={`${BIG} disabled:opacity-50`}
        >
            <Undo2 className="h-5 w-5" />
        </button>
    );
}
