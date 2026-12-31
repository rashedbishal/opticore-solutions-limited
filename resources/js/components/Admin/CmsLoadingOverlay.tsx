import type { GlobalEvent } from '@inertiajs/core';
import { router } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import { isPaginationVisit } from '@/lib/paginationVisit';

/** A visit shorter than this never shows the spinner (no flash on quick page changes). */
const SHOW_DELAY_MS = 150;
const BARS = Array.from({ length: 12 }, (_, i) => i);

interface CmsLoadingOverlayProps {
    /** When set, overrides the router-driven visibility (e.g. a manual "Signing In" transition). */
    forceVisible?: boolean;
    /** Cover only the page part it is placed in (which has to be `relative`): menus and headers stay clear and usable. */
    page?: boolean;
    /** The CMS shows a skeleton over its tables when only the page of a list changes: no spinner then. */
    quietForPagination?: boolean;
}

/**
 * The page-change loader: a frosted veil over the page part (never over the side panel or the header) with the macOS/iOS spinner (12 rounded bars, a dark head
 * moving clockwise with a fading trail, one turn a second) in the middle. Light veil with dark bars; with the dark
 * theme the veil is dark and the bars light. Shown by every Inertia visit that takes longer than 150 ms.
 * The veil stays in the page and is faded in and out with CSS; the look lives in `.cms-spinner*` in app.css.
 */
export default function CmsLoadingOverlay({
    forceVisible,
    page = false,
    quietForPagination = false,
}: CmsLoadingOverlayProps) {
    const [wanted, setWanted] = useState(false);

    useEffect(() => {
        let showTimer: ReturnType<typeof setTimeout>;

        const start = (event: GlobalEvent<'start'>) => {
            if (!event.detail.visit.showProgress) {
                return;
            }

            if (quietForPagination && isPaginationVisit(event.detail.visit)) {
                return;
            }

            clearTimeout(showTimer);
            showTimer = setTimeout(() => setWanted(true), SHOW_DELAY_MS);
        };

        const finish = () => {
            clearTimeout(showTimer);
            setWanted(false);
        };

        const offStart = router.on('start', start);
        const offFinish = router.on('finish', finish);
        const offNavigate = router.on('navigate', finish);

        return () => {
            clearTimeout(showTimer);
            offStart();
            offFinish();
            offNavigate();
        };
    }, [quietForPagination]);

    const visible = forceVisible ?? wanted;

    return (
        <div
            className={`cms-spinner-veil ${page ? 'cms-spinner-page' : ''}`}
            data-shown={visible}
            role="status"
            aria-live="polite"
            aria-label="Loading"
            aria-hidden={!visible}
        >
            <div className="cms-spinner" aria-hidden="true">
                {BARS.map((i) => (
                    <i key={i} style={{ '--i': i } as React.CSSProperties} />
                ))}
            </div>
            <span className="sr-only">Loading</span>
        </div>
    );
}
