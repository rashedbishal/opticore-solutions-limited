import type { ReactNode } from 'react';
import { useSyncExternalStore } from 'react';
import AskDialog from '@/components/Admin/AskDialog';
import CmsLoadingOverlay from '@/components/Admin/CmsLoadingOverlay';
import AppLayout from '@/components/Layout/AppLayout';
import ClientShell from '@/components/Layout/ClientShell';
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
            <div className="client-glass-dark relative flex-1">
                <CmsLoadingOverlay page />
                <AskDialog />
                <div className="portal-page relative mx-auto w-full max-w-6xl">
                    {children}
                </div>
            </div>
        );
    }

    return (
        <div className="cms-glass client-glass flex-1">
            <CmsBackground scoped />
            <CmsLoadingOverlay page />
            <AskDialog />
            <div className="client-glass-content portal-page mx-auto w-full max-w-6xl">
                {children}
            </div>
        </div>
    );
}

/** Use as `Page.layout = clientLayout` on a client portal page: the portal's own shell, the page in its glass. */
export const clientLayout = (page: ReactNode) => (
    <AppLayout bare>
        <ClientShell>
            <ClientGlass>{page}</ClientGlass>
        </ClientShell>
    </AppLayout>
);
