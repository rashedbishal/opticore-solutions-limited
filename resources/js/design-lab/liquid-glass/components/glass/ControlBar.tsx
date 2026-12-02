import { GlassIconButton } from './GlassIconButton';
import { GlassLayer } from './GlassLayer';
import { ChevronLeft, Plus, Ring } from './icons';

// Stage px, measured from the 9.21 s keyframe.
const ICON = 190;
const SPACING = 310;

type ControlBarProps = {
    active: boolean;
    onBack: () => void;
    onOpenMenu: () => void;
    onOpenViewer: () => void;
};

/** `<  +  O` in the horizontal control pill. */
export function ControlBar({
    active,
    onBack,
    onOpenMenu,
    onOpenViewer,
}: ControlBarProps) {
    return (
        <GlassLayer group="controls" active={active} anim="control-icons">
            <GlassIconButton
                label="Collapse"
                offsetX={-SPACING}
                onClick={onBack}
            >
                <ChevronLeft size={ICON} weight={1.9} />
            </GlassIconButton>
            <GlassIconButton label="Open menu" primary onClick={onOpenMenu}>
                <Plus size={ICON} weight={1.9} />
            </GlassIconButton>
            <GlassIconButton
                label="Open viewer"
                offsetX={SPACING}
                onClick={onOpenViewer}
            >
                <Ring size={ICON} weight={1.9} />
            </GlassIconButton>
        </GlassLayer>
    );
}
