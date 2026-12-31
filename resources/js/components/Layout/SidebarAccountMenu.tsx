import type { LucideIcon } from 'lucide-react';
import { Link } from '@inertiajs/react';
import { ChevronUp, LogOut } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

/** A page to go to (`href`) or something to do (`onSelect`). */
export type AccountItem = {
    name: string;
    icon: LucideIcon;
    href?: string;
    onSelect?: () => void;
};

/**
 * The side panel's account card, in all three portals. It is a button: the person's own pages and signing out open
 * above it (a drop-up), so they take no room from the menu until asked for. Escape, a press or a tab outside, or
 * choosing something closes it.
 */
export default function SidebarAccountMenu({
    name,
    role,
    items,
    path,
    signOut,
    avatarClass,
}: {
    name: string;
    role: string;
    items: AccountItem[];
    path: string;
    signOut: {
        href: string;
        label: string;
        disabled?: boolean;
        onClick?: () => void;
        onStart?: () => void;
        onFinish?: () => void;
    };
    avatarClass: string;
}) {
    const { label, ...signOutProps } = signOut;
    const [open, setOpen] = useState(false);
    const root = useRef<HTMLDivElement>(null);
    const trigger = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        if (!open) {
            return;
        }

        const outside = (event: Event) => {
            if (!root.current?.contains(event.target as Node)) {
                setOpen(false);
            }
        };
        const escape = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                setOpen(false);
                trigger.current?.focus();
            }
        };

        document.addEventListener('pointerdown', outside);
        document.addEventListener('focusin', outside);
        document.addEventListener('keydown', escape);

        return () => {
            document.removeEventListener('pointerdown', outside);
            document.removeEventListener('focusin', outside);
            document.removeEventListener('keydown', escape);
        };
    }, [open]);

    return (
        <div ref={root} className="relative">
            {open && (
                <div id="cms-account-menu" className="cms-account-menu">
                    {items.map((item) => {
                        const here =
                            item.href !== undefined &&
                            path.startsWith(item.href);
                        const body = (
                            <>
                                <item.icon
                                    className="cms-nav-icon"
                                    aria-hidden="true"
                                />
                                <span className="cms-nav-text">
                                    {item.name}
                                </span>
                            </>
                        );

                        return item.href !== undefined ? (
                            <Link
                                key={item.name}
                                data-plain
                                href={item.href}
                                onClick={() => setOpen(false)}
                                aria-current={here ? 'page' : undefined}
                                className={`cms-nav-link ${here ? 'is-active' : ''}`}
                            >
                                {body}
                            </Link>
                        ) : (
                            <button
                                key={item.name}
                                type="button"
                                data-plain
                                onClick={() => {
                                    setOpen(false);
                                    item.onSelect?.();
                                }}
                                className="cms-nav-link w-full"
                            >
                                {body}
                            </button>
                        );
                    })}
                    <Link
                        {...signOutProps}
                        method="post"
                        as="button"
                        data-plain
                        className="cms-side-signout mt-1 flex w-full items-center justify-center gap-2 disabled:opacity-50"
                    >
                        <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                        {label}
                    </Link>
                </div>
            )}
            <button
                ref={trigger}
                type="button"
                data-plain
                aria-expanded={open}
                aria-controls={open ? 'cms-account-menu' : undefined}
                onClick={() => setOpen(!open)}
                className="cms-side-user cms-account-trigger flex w-full items-center gap-2.5 text-left"
            >
                <span
                    aria-hidden="true"
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${avatarClass}`}
                >
                    {name.charAt(0).toUpperCase()}
                </span>
                <span className="min-w-0 flex-1">
                    <span className="cms-side-user-name block truncate">
                        {name}
                    </span>
                    <span className="cms-side-user-role block">{role}</span>
                </span>
                <ChevronUp
                    className={`cms-account-chevron h-4 w-4 shrink-0 ${open ? 'rotate-180' : ''}`}
                    aria-hidden="true"
                />
            </button>
        </div>
    );
}
