import type { Crumb } from '@/lib/cmsBreadcrumbs';
import { Link } from '@inertiajs/react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

const TEXT =
    'max-w-full truncate font-mono text-[10px] tracking-[0.08em] uppercase sm:tracking-[0.15em]';

/**
 * The route to this page. Not shown on a phone (the menu is the way back there); a tablet shows the last two steps.
 */
export default function CmsBreadcrumbs({ trail }: { trail: Crumb[] }) {
    return (
        <nav aria-label="Breadcrumb" className="hidden min-w-0 md:block">
            <ol className="flex min-w-0 flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-2">
                {trail.map((crumb, index) => {
                    const early = index < trail.length - 2;
                    const back = index === trail.length - 2;
                    // no chevron where the step before it is not beside it
                    const divider = back
                        ? 'hidden md:block'
                        : 'hidden sm:block';

                    return (
                        <li
                            key={`${index}-${crumb.label}`}
                            className={`min-w-0 items-center gap-2 ${early ? 'hidden md:flex' : 'flex'}`}
                        >
                            {index > 0 && (
                                <ChevronRight
                                    aria-hidden="true"
                                    className={`h-3.5 w-3.5 shrink-0 text-violet-500/40 ${divider}`}
                                    strokeWidth={2}
                                />
                            )}
                            {back && (
                                <ChevronLeft
                                    aria-hidden="true"
                                    className="-mr-1 h-3 w-3 shrink-0 text-violet-500/60 sm:hidden"
                                    strokeWidth={2}
                                />
                            )}
                            {crumb.href ? (
                                <Link
                                    href={crumb.href}
                                    className={`cms-crumb -my-2 min-w-0 py-2 text-violet-400/70 transition-colors hover:text-violet-400 ${TEXT}`}
                                >
                                    {crumb.label}
                                </Link>
                            ) : (
                                <span
                                    aria-current="page"
                                    className={`cms-crumb min-w-0 text-violet-400 ${TEXT}`}
                                >
                                    {crumb.label}
                                </span>
                            )}
                        </li>
                    );
                })}
            </ol>
        </nav>
    );
}
