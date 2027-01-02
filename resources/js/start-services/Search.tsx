/**
 * Find any service or sub service from a sub service's page. The round search
 * button (or "/") stretches into a field, with the list under it; typing
 * narrows the list, the arrows move through it and Enter opens. Escape or a
 * press anywhere else shrinks it back to the button.
 */
import type { KeyboardEvent } from 'react';
import { Link, router } from '@inertiajs/react';
import { ArrowUpRight, Search as Glass, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

export interface SearchGroup {
    slug: string;
    name: string;
    items: { slug: string; name: string; line: string }[];
}

export function Search({ groups }: { groups: SearchGroup[] }) {
    const box = useRef<HTMLDivElement>(null);
    const input = useRef<HTMLInputElement>(null);
    const button = useRef<HTMLButtonElement>(null);
    const [shown, setShown] = useState(false);
    const [query, setQuery] = useState('');
    const [at, setAt] = useState(0);

    const needle = query.trim().toLowerCase();
    const found = groups
        .map((group) => ({
            ...group,
            items: group.items.filter((item) =>
                `${group.name} ${item.name} ${item.line}`
                    .toLowerCase()
                    .includes(needle),
            ),
        }))
        .filter((group) => group.items.length > 0);
    const flat = found.flatMap((group) =>
        group.items.map((item) => `/services/${group.slug}/${item.slug}`),
    );

    const open = () => {
        setQuery('');
        setAt(0);
        setShown(true);
    };

    const close = (back = true) => {
        setShown(false);

        if (back) {
            requestAnimationFrame(() =>
                button.current?.focus({ preventScroll: true }),
            );
        }
    };

    useEffect(() => {
        if (shown) {
            // (the field is in the sticky header, inside the room the page keeps clear for jumps: a plain focus
            // would scroll the page to bring it out of there)
            input.current?.focus({ preventScroll: true });
        }
    }, [shown]);

    useEffect(() => {
        const slash = (event: globalThis.KeyboardEvent) => {
            if (event.key === '/' && event.target !== input.current) {
                event.preventDefault();
                open();
            }
        };
        const outside = (event: PointerEvent) => {
            if (!box.current?.contains(event.target as Node)) {
                setShown(false);
            }
        };
        window.addEventListener('keydown', slash);
        window.addEventListener('pointerdown', outside);

        return () => {
            window.removeEventListener('keydown', slash);
            window.removeEventListener('pointerdown', outside);
        };
    }, []);

    const steer = (event: KeyboardEvent) => {
        if (event.key === 'Escape') {
            event.preventDefault();
            close();
        } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            const step = event.key === 'ArrowDown' ? 1 : -1;
            const next = (at + step + flat.length) % (flat.length || 1);
            setAt(next);
            // only the list scrolls to the result, never the page
            const list = box.current?.querySelector('.osd-found');
            const found = list?.querySelectorAll('a')[next];

            if (list && found) {
                const view = list.getBoundingClientRect(),
                    item = found.getBoundingClientRect();
                list.scrollTop +=
                    Math.min(item.top - view.top, 0) +
                    Math.max(item.bottom - view.bottom, 0);
            }
        } else if (event.key === 'Enter' && flat[at]) {
            event.preventDefault();
            close(false);
            router.visit(flat[at]);
        }
    };

    return (
        <div
            ref={box}
            className="osd-search"
            data-open={shown || undefined}
            // tabbing out of the field and its list puts the button back
            onBlur={(event) => {
                const next = event.relatedTarget;

                if (next && !event.currentTarget.contains(next)) {
                    setShown(false);
                }
            }}
        >
            <div className="osd-find-bar">
                <button
                    ref={button}
                    type="button"
                    className="osd-seek"
                    onClick={() =>
                        shown
                            ? input.current?.focus({ preventScroll: true })
                            : open()
                    }
                    aria-label="Search services"
                    aria-expanded={shown}
                    aria-keyshortcuts="/"
                >
                    <Glass aria-hidden="true" />
                </button>
                {/* inert while shrunk: not reachable by Tab or a screen reader */}
                <div className="osd-find-field" inert={!shown}>
                    <input
                        ref={input}
                        type="search"
                        value={query}
                        placeholder="What do you need?"
                        aria-label="Search services"
                        aria-controls="osd-found"
                        autoComplete="off"
                        onKeyDown={steer}
                        onChange={(event) => {
                            setQuery(event.target.value);
                            setAt(0);
                        }}
                    />
                    <button
                        type="button"
                        aria-label="Close search"
                        onClick={() => close()}
                    >
                        <X aria-hidden="true" />
                    </button>
                </div>
            </div>

            {shown && (
                <div className="osd-found" id="osd-found" data-lenis-prevent>
                    {found.map((group) => (
                        <section key={group.slug}>
                            <h3>{group.name}</h3>
                            <ul>
                                {group.items.map((item) => {
                                    const href = `/services/${group.slug}/${item.slug}`;

                                    return (
                                        <li key={item.slug}>
                                            <Link
                                                href={href}
                                                prefetch="hover"
                                                cacheFor="1m"
                                                data-on={
                                                    flat[at] === href ||
                                                    undefined
                                                }
                                                onClick={() => close(false)}
                                            >
                                                {item.name}
                                                <ArrowUpRight aria-hidden="true" />
                                            </Link>
                                        </li>
                                    );
                                })}
                            </ul>
                        </section>
                    ))}
                    {found.length === 0 && (
                        <p role="status">Nothing matches “{query.trim()}”.</p>
                    )}
                </div>
            )}
        </div>
    );
}
