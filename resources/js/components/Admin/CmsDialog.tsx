import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { INPUT } from '@/components/Admin/Leads/ui';

/**
 * The parts of a CMS confirmation inside CmsModal, in the look of CmsDeleteDialog and CmsErrorDialog: a round icon
 * tile in the dialog's tone, a title and its text; then a row of actions under a hairline.
 */
export type CmsDialogTone = 'danger' | 'warning' | 'success' | 'info';

const TILE: Record<CmsDialogTone, string> = {
    danger: 'bg-[#ff383c]/15 text-[#ff383c]',
    warning: 'bg-amber-500/15 text-amber-600',
    success: 'bg-emerald-500/15 text-emerald-700',
    info: 'bg-[#2452d9]/12 text-[#2452d9]',
};

export function CmsDialogHead({
    tone,
    icon: Icon,
    title,
    children,
}: {
    tone: CmsDialogTone;
    icon: LucideIcon;
    title: ReactNode;
    /** the text under the title */
    children?: ReactNode;
}) {
    return (
        <div className="flex items-start gap-4">
            <div
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full ${TILE[tone]}`}
            >
                <Icon className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1 pt-0.5">
                <h2 className="text-lg font-bold text-white">{title}</h2>
                {children && (
                    <div className="mt-1 text-sm leading-relaxed text-[#3a3f55]">
                        {children}
                    </div>
                )}
            </div>
        </div>
    );
}

export function CmsDialogActions({ children }: { children: ReactNode }) {
    return (
        <div className="mt-6 flex items-center justify-end gap-3 border-t border-violet-500/10 pt-4">
            {children}
        </div>
    );
}

/** A worded confirm button in the dialog's row: red glass for something destructive. */
export const DIALOG_DANGER_BUTTON =
    'inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-br from-red-600 to-rose-500 px-5 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50';

/** A worded confirm button in the dialog's row: blue glass for anything else. */
export const DIALOG_PRIMARY_BUTTON =
    'inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-br from-violet-600 to-cyan-500 px-5 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50';

/** The label of a field in a dialog. */
export const DIALOG_LABEL = 'mb-1.5 block text-sm font-medium text-zinc-300';

/**
 * A password asked for inside a dialog (to confirm something destructive): its label, the field with a show / hide
 * eye (kept out of the glass), and the server's message under it. The page keeps its own show / hide state.
 */
export function CmsPasswordField({
    id,
    label,
    value,
    onChange,
    placeholder,
    error,
    shown,
    onToggle,
    autoFocus = true,
}: {
    id: string;
    label: string;
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
    error?: string;
    shown: boolean;
    onToggle: () => void;
    autoFocus?: boolean;
}) {
    return (
        <div>
            <label htmlFor={id} className={DIALOG_LABEL}>
                {label}
            </label>
            <div className="relative">
                <input
                    id={id}
                    type={shown ? 'text' : 'password'}
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    placeholder={placeholder}
                    autoFocus={autoFocus}
                    autoComplete="current-password"
                    className={`${INPUT} pr-11!`}
                />
                <button
                    type="button"
                    data-plain
                    aria-label={shown ? 'Hide password' : 'Show password'}
                    onClick={onToggle}
                    className="absolute top-1/2 right-1 flex h-9 w-9 -translate-y-1/2 items-center justify-center text-zinc-500 transition-colors hover:text-zinc-300"
                >
                    {shown ? (
                        <EyeOff className="h-4 w-4" />
                    ) : (
                        <Eye className="h-4 w-4" />
                    )}
                </button>
            </div>
            {error && <p className="mt-2 text-xs text-red-400">{error}</p>}
        </div>
    );
}
