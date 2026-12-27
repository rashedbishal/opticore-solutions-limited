import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from '@inertiajs/react';
import { AnimatePresence, m as motion } from 'framer-motion';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import { MODAL_ENTER } from './cmsModalMotion';

/**
 * Where the short messages of the CMS and the staff portal appear: under the top bar, in line with the page's right
 * edge, one below the other. (`data-gl-keep`: they float above the page, so they carry their own frosted glass.)
 */
export function Notices({ children }: { children: ReactNode }) {
    return (
        <div
            data-gl-keep
            className="pointer-events-none fixed top-16 right-4 z-[200] flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-3 sm:right-6 lg:right-8"
        >
            <AnimatePresence>{children}</AnimatePresence>
        </div>
    );
}

interface Props {
    error?: boolean;
    icon?: LucideIcon;
    title: string;
    /** the whole message opens this page */
    href?: string;
    onClose: () => void;
    children?: ReactNode;
}

export function Notice({
    error = false,
    icon,
    title,
    href,
    onClose,
    children,
}: Props) {
    const Icon = icon ?? (error ? AlertCircle : CheckCircle2);
    const body = (
        <>
            <Icon
                aria-hidden="true"
                className={`mt-0.5 h-5 w-5 shrink-0 ${error ? 'text-red-400' : 'text-emerald-400'}`}
            />
            <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-white">
                    {title}
                </span>
                <span className="mt-0.5 block text-sm break-words text-zinc-300 select-text">
                    {children}
                </span>
            </span>
        </>
    );
    const row = 'flex items-start gap-3 p-4 pr-14';

    return (
        <motion.div
            role={error ? 'alert' : 'status'}
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0, transition: MODAL_ENTER }}
            exit={{ opacity: 0, transition: { duration: 0.2 } }}
            className="pointer-events-auto relative rounded-2xl border bg-[#060c1a]"
        >
            {href ? (
                <Link
                    data-plain
                    href={href}
                    onClick={onClose}
                    className={`${row} rounded-2xl`}
                >
                    {body}
                </Link>
            ) : (
                <div className={row}>{body}</div>
            )}
            <button
                type="button"
                data-plain
                aria-label="Close message"
                onClick={onClose}
                className="absolute top-2 right-2 flex h-10 w-10 items-center justify-center rounded-full text-zinc-400 hover:text-zinc-200"
            >
                <X className="h-4 w-4" />
            </button>
        </motion.div>
    );
}
