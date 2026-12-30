import type { SharedPageProps } from '@/types';
import { usePage } from '@inertiajs/react';
import { UserMenu } from './UserMenu';

/** The account button on the services pages: the signed-in customer's, and nothing for a visitor who is not signed in. */
export function ServicesUserMenu() {
    const { auth } = usePage<SharedPageProps>().props;

    return auth?.user ? (
        <UserMenu name={auth.user.name} email={auth.user.email} />
    ) : null;
}
