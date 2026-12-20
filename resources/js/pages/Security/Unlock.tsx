import { Head, router, useForm } from '@inertiajs/react';
import { securityLayout } from '@/cms-glass/securityLayout';
import LockModal from '@/components/Security/LockModal';

/**
 * Where the server sends a locked or sensitive request that arrives without the page open (for example after
 * a reload): the CMS frame with the same glass lock modal.
 */
export default function Unlock({ mode }: { mode: 'password' | 'pin' }) {
    const form = useForm({ secret: '' });
    const pin = mode === 'pin';

    return (
        <>
            <Head title={pin ? 'Locked' : 'Confirm it is you'} />
            <LockModal
                pin={pin}
                secret={form.data.secret}
                error={form.errors.secret}
                processing={form.processing}
                onSecret={(value) => form.setData('secret', value)}
                onSubmit={() =>
                    form.post(
                        pin ? '/screen/unlock' : '/screen/confirm-password',
                    )
                }
                onSignOut={() => router.post('/staff/logout')}
            />
        </>
    );
}

Unlock.layout = securityLayout;
