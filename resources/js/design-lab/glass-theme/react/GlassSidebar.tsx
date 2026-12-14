import type { GlassMenuItem } from './GlassMenu';
import { GlassPanel } from './components';

interface GlassSidebarProps {
    items: GlassMenuItem[];
    selected: number;
    onSelect: (index: number) => void;
    label: string;
}

/**
 * A frosted glass sidebar. The chosen row is a soft grey capsule with a
 * coloured icon and label; the edge takes the colour of whatever is beside
 * the panel.
 */
export function GlassSidebar({
    items,
    selected,
    onSelect,
    label,
}: GlassSidebarProps) {
    return (
        <GlassPanel radius={30} draggable={false} className="w-64 p-3">
            <nav aria-label={label} className="flex flex-col gap-1">
                {items.map((item, i) => (
                    <button
                        key={item.label}
                        type="button"
                        aria-current={i === selected ? 'page' : undefined}
                        className={`gl-row h-11 ${i === selected ? 'gl-row--on' : ''}`}
                        onClick={() => onSelect(i)}
                    >
                        {item.icon}
                        {item.label}
                    </button>
                ))}
            </nav>
        </GlassPanel>
    );
}
