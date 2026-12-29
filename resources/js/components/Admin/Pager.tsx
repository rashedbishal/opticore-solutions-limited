import { Link } from '@inertiajs/react';
import { QUIET_SMALL } from '@/cms-glass/buttons';

export interface PagerInfo {
    page: number;
    last: number;
    total: number;
}

/** Previous and Next under a long list. Nothing is shown while everything fits on one page. */
export default function Pager({
    pages,
    url,
}: {
    pages: PagerInfo;
    url: string;
}) {
    if (pages.last <= 1) {
        return null;
    }

    const step = (to: number, label: string) =>
        to < 1 || to > pages.last ? (
            <span aria-disabled="true" className={`${QUIET_SMALL} opacity-40`}>
                {label}
            </span>
        ) : (
            <Link href={`${url}?page=${to}`} className={QUIET_SMALL}>
                {label}
            </Link>
        );

    return (
        <nav
            aria-label="Pages"
            className="mt-4 flex flex-wrap items-center justify-center gap-4"
        >
            {step(pages.page - 1, 'Previous')}
            <span className="text-xs text-theme-muted">
                Page {pages.page} of {pages.last} · {pages.total} in all
            </span>
            {step(pages.page + 1, 'Next')}
        </nav>
    );
}
