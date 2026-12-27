import GlassErrorPage, { readable } from '@/cms-glass/GlassErrorPage';

interface ErrorPageProps {
    status: number;
    message?: string;
}

const titles: Record<number, string> = {
    403: 'Access denied',
    404: 'Page not found',
    429: 'Too many requests',
    500: 'Server error',
    503: 'Under maintenance',
};

const descriptions: Record<number, string> = {
    403: "You don't have permission to access this page.",
    404: "The page you're looking for doesn't exist or has been moved.",
    429: "You've made too many attempts in a short time. Please wait a moment and try again.",
    500: 'Something went wrong on our end. Please try again later.',
    503: "We're currently undergoing maintenance. Please check back shortly.",
};

export default function Error({ status, message }: ErrorPageProps) {
    return (
        <GlassErrorPage
            status={status}
            title={titles[status] ?? 'Error'}
            description={
                readable(message) ??
                descriptions[status] ??
                'An unexpected error occurred.'
            }
            home="/"
            homeLabel="Go home"
        />
    );
}

// Opt-out of default layout; this is a full-screen standalone page.
Error.layout = (page: React.ReactNode) => page;
