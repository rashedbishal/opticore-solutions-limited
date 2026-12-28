import type { SharedPageProps } from '@/types';
import { Link, usePage } from '@inertiajs/react';
import { QUIET_SMALL } from '@/cms-glass/buttons';

/** A link to a record's change history, for Super Admins only (AUD-11). */
export default function HistoryLink({
    type,
    id,
}: {
    type: string;
    id: string | number;
}) {
    const user = usePage<SharedPageProps>().props.auth?.user as
        | { is_super_admin?: boolean; full_access?: boolean }
        | undefined;

    if (!user?.is_super_admin && !user?.full_access) {
        return null;
    }

    return (
        <Link href={`/admin/history/${type}/${id}`} className={QUIET_SMALL}>
            History →
        </Link>
    );
}
