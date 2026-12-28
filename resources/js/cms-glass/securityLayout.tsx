import type { ReactElement } from 'react';
import AdminLayout from '@/components/Layout/AdminLayout';
import StaffLayout from '@/components/Layout/StaffLayout';

/**
 * The shared security screens are used by admins and employees. They sit in the CMS frame of whoever is
 * signed in: the admin sidebar for people who can use the CMS, the employee portal for everyone else.
 *
 * Use as `Page.layout = securityLayout`. It hands back the frame itself, with nothing wrapped round it: only then is
 * it the same frame as on the page before, and the sidebar and header stay where they are when the page changes.
 */
export const securityLayout = (
    page: ReactElement<{ cmsFrame?: 'admin' | 'staff' | null }>,
) =>
    page.props?.cmsFrame === 'staff' ? (
        <StaffLayout>{page}</StaffLayout>
    ) : (
        <AdminLayout>{page}</AdminLayout>
    );
