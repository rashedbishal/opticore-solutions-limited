import { Head } from '@inertiajs/react';
import CmsBackground from '@/cms-glass/CmsBackground';
import useCmsLight from '@/cms-glass/useCmsLight';

interface CmsErrorProps {
    status: number;
    message?: string;
    home: string;
}

const titles: Record<number, string> = {
    403: 'Access denied',
    404: 'Page not found',
    429: 'Too many requests',
    500: 'Server error',
    503: 'Under maintenance',
};

const descriptions: Record<number, string> = {
    403: "You don't have permission to open this page. Ask a Super Admin if you need access.",
    404: "This page doesn't exist or has been moved.",
    429: 'Too many attempts in a short time. Wait a moment and try again.',
    500: 'Something went wrong on our side. Please try again shortly.',
    503: 'The system is being updated. Please check back in a few minutes.',
};

/** The error page for admin and staff screens: the CMS glass look instead of the website's dark page. */
export default function CmsError({ status, message, home }: CmsErrorProps) {
    useCmsLight();

    return (
        <div className="cms-glass flex min-h-screen items-center justify-center px-4 py-10">
            <Head>
                <title>{`${status} — ${titles[status] ?? 'Error'}`}</title>
                <meta name="robots" content="noindex, nofollow" />
            </Head>
            <CmsBackground />
            <section className="relative z-10 w-full max-w-md rounded-3xl border border-white/60 p-8 text-center sm:p-10">
                <p className="text-7xl font-bold tracking-tight text-violet-600 sm:text-8xl">
                    {status}
                </p>
                <h1 className="mt-3 text-2xl font-bold">
                    {titles[status] ?? 'Error'}
                </h1>
                <p className="mt-3 text-sm text-zinc-600">
                    {message || descriptions[status] || 'Something went wrong.'}
                </p>
                <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                    <a
                        href={home}
                        className="rounded-full px-6 py-2.5 text-sm font-semibold"
                    >
                        Back to the CMS
                    </a>
                    <button
                        type="button"
                        onClick={() => window.history.back()}
                        className="rounded-full px-6 py-2.5 text-sm font-semibold"
                    >
                        Go back
                    </button>
                </div>
            </section>
        </div>
    );
}

CmsError.layout = (page: React.ReactNode) => page;
