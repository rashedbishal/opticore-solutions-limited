import type { ReactNode } from 'react';
import { usePage } from '@inertiajs/react';
import AdminLayout from '@/components/Layout/AdminLayout';
import StaffLayout from '@/components/Layout/StaffLayout';

/**
 * The shared security screens are used by admins and employees. They sit in the CMS frame of whoever is
 * signed in: the admin sidebar for people who can use the CMS, the employee portal for everyone else.
 */
function Frame({ children }: { children: ReactNode }) {
    const { cmsFrame } = usePage<{ cmsFrame?: 'admin' | 'staff' | null }>()
        .props;

    return cmsFrame === 'staff' ? (
        <StaffLayout>{children}</StaffLayout>
    ) : (
        <AdminLayout>{children}</AdminLayout>
    );
}

/** Use as `Page.layout = securityLayout`. */
export const securityLayout = (page: ReactNode) => <Frame>{page}</Frame>;
