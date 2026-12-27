import GlassErrorPage, { readable } from '@/cms-glass/GlassErrorPage';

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

/** The error page for admin and staff screens: the shared glass card with the CMS's words. */
export default function CmsError({ status, message, home }: CmsErrorProps) {
    return (
        <GlassErrorPage
            status={status}
            title={titles[status] ?? 'Error'}
            description={
                readable(message) ??
                descriptions[status] ??
                'Something went wrong.'
            }
            home={home}
            homeLabel="Back to the CMS"
        />
    );
}

CmsError.layout = (page: React.ReactNode) => page;
