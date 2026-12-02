import { GlassIconButton } from './GlassIconButton';
import { GlassLayer } from './GlassLayer';
import { ChevronLeft, ChevronRight, Close } from './icons';

type PagerProps = {
    active: boolean;
    canPrev: boolean;
    canNext: boolean;
    onPrev: () => void;
    onNext: () => void;
};

/** `<  >` in the action pill: page through the scenes. */
export function PagerButtons({
    active,
    canPrev,
    canNext,
    onPrev,
    onNext,
}: PagerProps) {
    return (
        <GlassLayer group="viewer" active={active} anim="pager-icons">
            <GlassIconButton
                label="Previous scene"
                offsetX={-180}
                hit={260}
                disabled={!canPrev}
                onClick={onPrev}
            >
                <ChevronLeft size={200} weight={1.8} />
            </GlassIconButton>
            <GlassIconButton
                label="Next scene"
                offsetX={180}
                hit={260}
                disabled={!canNext}
                primary
                onClick={onNext}
            >
                <ChevronRight size={200} weight={1.8} />
            </GlassIconButton>
        </GlassLayer>
    );
}

type CloseProps = { active: boolean; onClose: () => void };

/** `X` in the detached bubble: leave the viewer. */
export function CloseButton({ active, onClose }: CloseProps) {
    return (
        <GlassLayer group="viewer-close" active={active} anim="close-icon">
            <GlassIconButton label="Close viewer" hit={300} onClick={onClose}>
                <Close size={118} weight={2.6} />
            </GlassIconButton>
        </GlassLayer>
    );
}
