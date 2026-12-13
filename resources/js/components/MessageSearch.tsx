import { router } from '@inertiajs/react';
import { useState } from 'react';

/**
 * A small search box for a message list. It reloads the current page with the
 * search in the address (`param`), so the server looks through the whole
 * history of rooms the person belongs to.
 */
export default function MessageSearch({
    param,
    label = 'Search messages',
}: {
    param: string;
    label?: string;
}) {
    const initial =
        new URLSearchParams(window.location.search).get(param) ?? '';
    const [value, setValue] = useState(initial);
    const go = (q: string) =>
        router.get(window.location.pathname, q === '' ? {} : { [param]: q }, {
            preserveState: true,
            preserveScroll: true,
            replace: true,
        });

    return (
        <form
            role="search"
            className="flex flex-wrap items-center gap-2 text-sm"
            onSubmit={(e) => {
                e.preventDefault();
                go(value.trim());
            }}
        >
            <input
                type="search"
                aria-label={label}
                placeholder={label}
                value={value}
                onChange={(e) => setValue(e.target.value)}
                className="min-w-48 flex-1 rounded-lg border border-theme bg-theme-surface px-3 py-1.5"
            />
            <button
                type="submit"
                className="rounded-lg border border-theme px-3 py-1.5"
            >
                Search
            </button>
            {initial !== '' && (
                <button
                    type="button"
                    className="rounded-lg border border-theme px-3 py-1.5"
                    onClick={() => {
                        setValue('');
                        go('');
                    }}
                >
                    Clear
                </button>
            )}
        </form>
    );
}
