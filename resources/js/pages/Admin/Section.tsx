import type { AdminSection } from '@/types';
import type { SharedPageProps } from '@/types';
import type { ReactNode } from 'react';
import { Link, usePage } from '@inertiajs/react';
import { Clock } from 'lucide-react';
import AdminLayout from '@/components/Layout/AdminLayout';
import { GOVERNANCE_SECTION_KEY, governanceExtras } from '@/lib/cmsExtraLinks';

interface SectionProps {
    section: AdminSection;
    figures?: { label: string; value: string; url: string }[];
}

const tileClassName =
    'group flex items-center justify-between rounded-xl border border-violet-500/15 bg-[#060c1a]/80 px-5 py-4 whitespace-normal! transition-colors hover:border-violet-500/40';

export default function Section({ section, figures = [] }: SectionProps) {
    const { auth } = usePage<SharedPageProps>().props;
    // the security and oversight pages that belong here (see lib/cmsExtraLinks)
    const extras =
        section.key === GOVERNANCE_SECTION_KEY
            ? governanceExtras(auth.user)
            : [];

    return (
        <div>
            <h1 className="text-2xl font-bold text-white">{section.label}</h1>
            <p className="mt-1 mb-6 text-sm text-slate-400">
                {section.description}
            </p>

            {figures.length > 0 && (
                <div className="mb-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {figures.map((figure) => (
                        <Link
                            key={figure.label}
                            href={figure.url}
                            className="rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-4 hover:border-violet-500/40"
                        >
                            <span className="block text-xs text-slate-400">
                                {figure.label}
                            </span>
                            <span className="text-xl font-bold text-white">
                                {figure.value}
                            </span>
                        </Link>
                    ))}
                </div>
            )}

            <p className="mb-3 font-mono text-[10px] tracking-[0.2em] text-violet-400/60 uppercase">
                Modules
            </p>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {section.modules.map((module) =>
                    module.external ? (
                        <a
                            key={module.key}
                            href={module.href}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={tileClassName}
                        >
                            <span className="text-center text-sm font-medium text-white">
                                {module.label}
                            </span>
                        </a>
                    ) : (
                        <Link
                            key={module.key}
                            href={module.href}
                            className={tileClassName}
                        >
                            <span className="text-center text-sm font-medium text-white">
                                {module.label}
                            </span>
                        </Link>
                    ),
                )}
                {extras.map((link) => (
                    <Link
                        key={link.href}
                        href={link.href}
                        className={tileClassName}
                    >
                        <span className="text-center text-sm font-medium text-white">
                            {link.name}
                        </span>
                    </Link>
                ))}
                {section.modules.length === 0 && extras.length === 0 && (
                    <p className="text-sm text-slate-500">
                        No modules granted in this section yet.
                    </p>
                )}
            </div>

            {section.planned.length > 0 && (
                <p className="mt-10 mb-3 font-mono text-[10px] tracking-[0.2em] text-slate-500 uppercase">
                    Planned, not built yet
                </p>
            )}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {section.planned.map((module) => (
                    <div
                        key={module.code}
                        aria-disabled="true"
                        className="flex cursor-not-allowed items-center justify-between rounded-xl border border-white/5 bg-white/[0.02] px-5 py-4 opacity-50"
                    >
                        <span className="text-sm text-slate-400">
                            {module.label}
                        </span>
                        <span className="flex items-center gap-1.5 font-mono text-[10px] tracking-wide text-slate-500">
                            <Clock className="h-3 w-3" />
                            {module.code}
                        </span>
                    </div>
                ))}
            </div>
        </div>
    );
}

Section.layout = (page: ReactNode) => (
    <AdminLayout title="Section">{page}</AdminLayout>
);
