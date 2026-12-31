import { SearchX } from 'lucide-react';

/** What a list shows when a search finds nothing: what was searched, a hint and a way back to the whole list. */
export default function NoMatch({
    search,
    what,
    onClear,
}: {
    search: string;
    /** the plural name of what is listed, e.g. "categories" */
    what: string;
    onClear: () => void;
}) {
    return (
        <div className="mx-auto flex max-w-sm flex-col items-center gap-2 py-6">
            <span className="mb-1 inline-flex h-14 w-14 items-center justify-center rounded-full bg-[#2452d9]/10 text-[#2452d9]">
                <SearchX className="h-7 w-7" strokeWidth={2} />
            </span>
            <p className="text-lg font-semibold text-[#151a28]">
                No {what} match “{search}”
            </p>
            <p className="text-sm text-zinc-500">Try another word.</p>
            <button
                type="button"
                onClick={onClear}
                className="mt-2 inline-flex h-10 items-center rounded-full px-5 text-sm font-medium text-[#2452d9]"
            >
                Clear search
            </button>
        </div>
    );
}
