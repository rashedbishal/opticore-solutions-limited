import { countCharacters } from '@/lib/announcement';

/** "120 / 160 characters" under a field; red with the number to cut once the text is too long. */
export default function CharacterCount({
    id,
    text,
    max,
    className = '',
}: {
    id: string;
    text: string;
    max: number;
    className?: string;
}) {
    const used = countCharacters(text);
    const over = used - max;

    return (
        <p
            id={id}
            className={`mt-1 text-right text-xs tabular-nums ${over > 0 ? 'font-semibold text-red-400' : className}`}
        >
            {used.toLocaleString('en')} / {max.toLocaleString('en')} characters
            {over > 0 && ` · ${over.toLocaleString('en')} too many`}
        </p>
    );
}
