/**
 * The round button at the top right for a signed-in customer: their initial in a circle, opening a menu of the portal
 * pages they come back for, with Log out last.
 * Pure on purpose (no Inertia): the home page, which is its own app, uses it too, and hands it the name and email. Escape
 * and a press anywhere else close it; the arrow keys, Home and End move through it, as a menu button should.
 */
import type { KeyboardEvent } from 'react';
import {
    FileText,
    FolderKanban,
    Inbox,
    LayoutDashboard,
    LogOut,
    Receipt,
    Settings,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { framed } from './frame';
import './user-menu.css';

// plain links: the home page has no router, and the portal is another part of the site
const PAGES = [
    { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
    { label: 'My projects', href: '/projects', icon: FolderKanban },
    { label: 'My requests', href: '/order-requests', icon: Inbox },
    { label: 'My quotations', href: '/quotations', icon: FileText },
    { label: 'My invoices', href: '/invoices', icon: Receipt },
    { label: 'Account settings', href: '/profile', icon: Settings },
];

export function UserMenu({ name, email }: { name: string; email?: string }) {
    const [open, setOpen] = useState(false);
    const root = useRef<HTMLDivElement>(null);
    const button = useRef<HTMLButtonElement>(null);
    const menu = useRef<HTMLDivElement>(null);
    const initial = (name.trim()[0] ?? '?').toUpperCase();
    // (read when the menu is open, in the browser: this component is also rendered on the server, which has no document)
    const csrfToken = () =>
        document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')
            ?.content ?? '';

    const items = () =>
        Array.from(
            menu.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ??
                [],
        );

    useEffect(() => {
        if (!open) {
            return;
        }

        items()[0]?.focus({ preventScroll: true });

        const outside = (event: PointerEvent) => {
            if (!root.current?.contains(event.target as Node)) {
                setOpen(false);
            }
        };
        const escape = (event: globalThis.KeyboardEvent) => {
            if (event.key === 'Escape') {
                setOpen(false);
                button.current?.focus();
            }
        };

        document.addEventListener('pointerdown', outside);
        document.addEventListener('keydown', escape);

        return () => {
            document.removeEventListener('pointerdown', outside);
            document.removeEventListener('keydown', escape);
        };
    }, [open]);

    const move = (event: KeyboardEvent) => {
        if (event.key === 'Tab') {
            setOpen(false);

            return;
        }

        const all = items();
        const at = all.indexOf(document.activeElement as HTMLElement);
        const to = {
            ArrowDown: (at + 1) % all.length,
            ArrowUp: (at - 1 + all.length) % all.length,
            Home: 0,
            End: all.length - 1,
        }[event.key];

        if (to !== undefined) {
            event.preventDefault();
            all[to]?.focus();
        }
    };

    // the services pages can run inside a frame: a portal page takes the whole window
    const target = framed() ? '_top' : undefined;

    return (
        <div className="oum" ref={root}>
            <button
                ref={button}
                type="button"
                className="oum-button"
                aria-haspopup="menu"
                aria-expanded={open}
                aria-label={`Account menu for ${name}`}
                onClick={() => setOpen((value) => !value)}
            >
                {initial}
            </button>
            {open && (
                <div
                    ref={menu}
                    className="oum-menu"
                    role="menu"
                    aria-label="Account"
                    data-lenis-prevent
                    onKeyDown={move}
                >
                    <div className="oum-who" role="presentation">
                        <b>{name}</b>
                        {email && <span>{email}</span>}
                    </div>
                    {PAGES.map(({ label, href, icon: Icon }) => (
                        <a
                            key={href}
                            href={href}
                            target={target}
                            role="menuitem"
                        >
                            <Icon aria-hidden="true" />
                            {label}
                        </a>
                    ))}
                    {/* A plain form: it signs out in the whole window, also from inside the services frame. */}
                    <form method="post" action="/logout" target={target}>
                        <input
                            type="hidden"
                            name="_token"
                            value={csrfToken()}
                        />
                        <button type="submit" role="menuitem">
                            <LogOut aria-hidden="true" />
                            Log out
                        </button>
                    </form>
                </div>
            )}
        </div>
    );
}
