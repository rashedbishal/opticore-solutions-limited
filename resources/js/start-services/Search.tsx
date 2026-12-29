/**
 * Find any service or sub service from a sub service's page. The header button
 * (or "/") turns into a field where it stands, with the list under it; typing
 * narrows the list, the arrows move through it and Enter opens. Escape or a
 * press anywhere else puts the button back.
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
        group.items.map((item) => `/start-services/${group.slug}/${item.slug}`),
    );

    const open = () => {
        setQuery('');
        setAt(0);
        setShown(true);
    };

    const close = (back = true) => {
        setShown(false);

        if (back) {
            requestAnimationFrame(() => button.current?.focus());
        }
    };

    useEffect(() => {
        if (shown) {
            input.current?.focus();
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
            box.current
                ?.querySelectorAll('.osd-found a')
                [next]?.scrollIntoView({ block: 'nearest' });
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
            {!shown ? (
                <button
                    ref={button}
                    type="button"
                    className="osd-seek"
                    onClick={open}
                    aria-label="Search services"
                    aria-keyshortcuts="/"
                >
                    <Glass aria-hidden="true" />
                    <b>Search services</b>
                    <kbd aria-hidden="true">/</kbd>
                </button>
            ) : (
                <>
                    <div className="osd-find-bar">
                        <Glass aria-hidden="true" />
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

                    <div className="osd-found" id="osd-found">
                        {found.map((group) => (
                            <section key={group.slug}>
                                <h3>{group.name}</h3>
                                <ul>
                                    {group.items.map((item) => {
                                        const href = `/start-services/${group.slug}/${item.slug}`;

                                        return (
                                            <li key={item.slug}>
                                                <Link
                                                    href={href}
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
                            <p role="status">
                                Nothing matches “{query.trim()}”.
                            </p>
                        )}
                    </div>
                </>
            )}
        </div>
    );
}
