import { Head } from '@inertiajs/react';
import CmsBackground from '@/cms-glass/CmsBackground';
import useCmsLight from '@/cms-glass/useCmsLight';

interface GlassErrorPageProps {
    status: number;
    title: string;
    description: string;
    home: string;
    homeLabel: string;
}

/** The framework's own wording ("The route x could not be found.") tells a visitor nothing. */
export const readable = (message?: string) =>
    message && !/^(The route |No query results )/.test(message)
        ? message
        : undefined;

/** One glass card on the waves: the error page of the website, the CMS and the staff portal. */
export default function GlassErrorPage({
    status,
    title,
    description,
    home,
    homeLabel,
}: GlassErrorPageProps) {
    useCmsLight();

    return (
        <div className="cms-glass flex min-h-dvh items-center justify-center px-4 py-6">
            <Head>
                <title>{`${status} — ${title}`}</title>
                <meta name="robots" content="noindex, nofollow" />
            </Head>
            <CmsBackground />
            <section className="relative z-10 w-full max-w-md rounded-3xl border border-white/60 p-[min(6vh,2.5rem)] text-center">
                <img
                    src="/images/logo/opticore-logo.webp"
                    alt="Opticore Solutions"
                    width={623}
                    height={168}
                    className="mx-auto mb-[min(3vh,1.5rem)] h-9 w-auto"
                />
                <p className="text-[min(17vh,6rem)] leading-none font-bold tracking-tight text-violet-600">
                    {status}
                </p>
                <h1 className="mt-3 text-2xl font-bold">{title}</h1>
                <p className="mt-3 text-sm text-zinc-600">{description}</p>
                <div className="mt-[min(5vh,2rem)] flex flex-wrap items-center justify-center gap-3">
                    <a
                        href={home}
                        className="rounded-full from-violet-600 px-6 py-2.5 text-sm font-semibold"
                    >
                        {homeLabel}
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
