import type { ReactNode } from 'react';
import { useSyncExternalStore } from 'react';
import AskDialog from '@/components/Admin/AskDialog';
import CmsLoadingOverlay from '@/components/Admin/CmsLoadingOverlay';
import AppLayout from '@/components/Layout/AppLayout';
import CmsBackground from './CmsBackground';

const subscribe = (notify: () => void) => {
    const observer = new MutationObserver(notify);
    observer.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['class'],
    });

    return () => observer.disconnect();
};

/** Follows the visitor's theme: the website's own header/footer are never touched. */
function useDark() {
    return useSyncExternalStore(
        subscribe,
        () => document.documentElement.classList.contains('dark'),
        () => false,
    );
}

/**
 * Client portal pages: in the light theme the content sits on the live waves with the shared glass layer;
 * in the dark theme the page stays as it is and its panels, buttons and fields get a dark glass look.
 */
export function ClientGlass({ children }: { children: ReactNode }) {
    const dark = useDark();

    if (dark) {
        return (
            <div className="client-glass-dark relative">
                <CmsLoadingOverlay page />
                <AskDialog />
                {children}
            </div>
        );
    }

    return (
        <div className="cms-glass client-glass">
            <CmsBackground scoped />
            <CmsLoadingOverlay page />
            <AskDialog />
            <div className="client-glass-content">{children}</div>
        </div>
    );
}

/** Use as `Page.layout = clientLayout` on a client portal page. */
export const clientLayout = (page: ReactNode) => (
    <AppLayout>
        <ClientGlass>{page}</ClientGlass>
    </AppLayout>
);
