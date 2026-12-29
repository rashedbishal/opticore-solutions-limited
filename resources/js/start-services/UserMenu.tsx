/**
 * The round button at the top right for a signed-in customer: their initial in a circle, opening a small menu (Log out for now).
 * Pure on purpose (no Inertia): the home page, which is its own app, uses it too, and hands it the name. Escape and a press anywhere else
 * close it, and it is a menu button for assistive technology (aria-haspopup, aria-expanded).
 */
import { useEffect, useRef, useState } from 'react';
import { framed } from './frame';
import './user-menu.css';

export function UserMenu({ name }: { name: string }) {
    const [open, setOpen] = useState(false);
    const root = useRef<HTMLDivElement>(null);
    const button = useRef<HTMLButtonElement>(null);
    const initial = (name.trim()[0] ?? '?').toUpperCase();
    const csrf =
        document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')
            ?.content ?? '';

    useEffect(() => {
        if (!open) {
            return;
        }

        const outside = (event: PointerEvent) => {
            if (!root.current?.contains(event.target as Node)) {
                setOpen(false);
            }
        };
        const escape = (event: KeyboardEvent) => {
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
                <div className="oum-menu" role="menu" aria-label="Account">
                    <p className="oum-who">{name}</p>
                    {/* A plain form: it signs out in the whole window, also from inside the services frame. */}
                    <form
                        method="post"
                        action="/logout"
                        target={framed() ? '_top' : undefined}
                    >
                        <input type="hidden" name="_token" value={csrf} />
                        <button type="submit" role="menuitem" autoFocus>
                            Log out
                        </button>
                    </form>
                </div>
            )}
        </div>
    );
}
