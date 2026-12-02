import type { ComponentType, KeyboardEvent } from 'react';
import { SCENES } from '../../states/glassMachine';
import { GlassLayer } from './GlassLayer';
import { Hexagon, Ring, Square, Triangle } from './icons';

const ITEMS: {
    label: string;
    Glyph: ComponentType<{ size: number; weight?: number }>;
}[] = [
    { label: 'One', Glyph: Ring },
    { label: 'Two', Glyph: Triangle },
    { label: 'Three', Glyph: Square },
    { label: 'Four', Glyph: Hexagon },
];

type MenuListProps = {
    active: boolean;
    /** Index of the scene currently shown, to mark the matching row. */
    currentScene: number;
    onSelect: (index: number) => void;
};

/** Arrow keys, Home and End move between rows, per the ARIA menu pattern. */
function onMenuKeyDown(e: KeyboardEvent<HTMLUListElement>) {
    const items = [
        ...e.currentTarget.querySelectorAll<HTMLButtonElement>(
            '[role="menuitem"]',
        ),
    ];
    const i = items.indexOf(document.activeElement as HTMLButtonElement);
    const next =
        e.key === 'ArrowDown'
            ? (i + 1) % items.length
            : e.key === 'ArrowUp'
              ? (i - 1 + items.length) % items.length
              : e.key === 'Home'
                ? 0
                : e.key === 'End'
                  ? items.length - 1
                  : -1;

    if (next < 0) {
        return;
    }

    e.preventDefault();
    items[next].focus();
}

/** The four-row list in the vertical menu. Each row opens the viewer on a scene. */
export function MenuList({ active, currentScene, onSelect }: MenuListProps) {
    return (
        <GlassLayer group="menu" active={active}>
            <ul
                role="menu"
                aria-label="Scenes"
                onKeyDown={onMenuKeyDown}
                className="m-0 flex h-full list-none flex-col justify-center gap-[16px] px-[30px] py-0"
            >
                {ITEMS.map(({ label, Glyph }, i) => (
                    <li key={label} role="none" data-anim="menu-item">
                        <button
                            type="button"
                            role="menuitem"
                            aria-label={`${label}: ${SCENES[i + 1].name}`}
                            aria-current={currentScene === i + 1 || undefined}
                            data-autofocus={i === 0 || undefined}
                            onClick={() => onSelect(i)}
                            className="flex h-[150px] w-full cursor-pointer items-center gap-[46px] rounded-[48px] pl-[48px] text-left text-[64px] leading-none font-normal tracking-tight text-inherit transition-colors duration-200 hover:bg-white/25 focus-visible:outline-[6px] focus-visible:outline-offset-[-6px] focus-visible:outline-(--glass-ink) active:bg-white/35"
                        >
                            <Glyph size={72} weight={1.6} />
                            {label}
                        </button>
                    </li>
                ))}
            </ul>
        </GlassLayer>
    );
}
