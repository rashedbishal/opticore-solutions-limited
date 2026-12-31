import { router } from '@inertiajs/react';
import { Search, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

/**
 * A search button that opens into a search box. Closed it is a round glass button (like the Add button beside it); a
 * click widens that same glass piece, smoothly, into a field. What is typed is sent to the server (the list is paged,
 * so only the server can search all of it) a moment after the typing stops, and the list comes back from the first page.
 */
export default function ExpandingSearch({
    url,
    value,
    label,
    placeholder,
}: {
    /** the address of the list (without the query) */
    url: string;
    /** the search the list is showing now */
    value: string;
    label: string;
    placeholder: string;
}) {
    const [open, setOpen] = useState(value !== '');
    const [text, setText] = useState(value);
    const input = useRef<HTMLInputElement>(null);
    const sent = useRef(value);

    // the search is sent a moment after the typing stops
    useEffect(() => {
        if (text.trim() === sent.current.trim()) {
            return;
        }

        const timer = setTimeout(() => {
            sent.current = text;
            router.get(url, text.trim() === '' ? {} : { search: text.trim() }, {
                preserveState: true,
                preserveScroll: true,
                replace: true,
            });
        }, 350);

        return () => clearTimeout(timer);
    }, [text, url]);

    const openBox = () => {
        setOpen(true);
        // (the box has to have started widening before it can take the cursor)
        requestAnimationFrame(() => input.current?.focus());
    };

    const clear = () => {
        setText('');
        input.current?.focus();
    };

    return (
        <div
            data-expanding-search
            data-open={open}
            className="relative inline-flex h-10 shrink-0 items-center"
        >
            <input
                ref={input}
                type="search"
                aria-label={label}
                placeholder={open ? placeholder : ''}
                value={text}
                readOnly={!open}
                data-expanding
                style={{
                    paddingLeft: open ? 44 : 0,
                    paddingRight: open ? 40 : 0,
                }}
                tabIndex={0}
                onChange={(e) => setText(e.target.value)}
                onClick={() => !open && openBox()}
                onFocus={() => !open && openBox()}
                onBlur={() => text.trim() === '' && setOpen(false)}
                onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                        if (text !== '') {
                            setText('');
                        } else {
                            setOpen(false);
                            input.current?.blur();
                        }
                    }
                }}
                className={`h-10 [appearance:textfield] rounded-full border-0 py-0 text-sm text-[#151a28] outline-none [&::-webkit-search-cancel-button]:hidden ${
                    open
                        ? 'w-[min(280px,calc(100vw-7rem))] cursor-text'
                        : 'w-10 cursor-pointer text-transparent caret-transparent'
                }`}
            />
            <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-[10px] h-5 w-5 text-[#151a28]"
                strokeWidth={2.5}
            />
            {open && text !== '' && (
                <button
                    type="button"
                    data-plain
                    aria-label="Clear the search"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={clear}
                    className="absolute right-2 inline-flex h-7 w-7 items-center justify-center rounded-full text-zinc-500 hover:text-zinc-800"
                >
                    <X className="h-4 w-4" />
                </button>
            )}
        </div>
    );
}
