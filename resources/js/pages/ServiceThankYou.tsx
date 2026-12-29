import type { ComponentProps, ReactNode } from 'react';
import { Head } from '@inertiajs/react';
import ServiceThankYou from '@/start-services/ServiceThankYou';

/** The end of a successful payment: the whole window, without the site's header or footer. */
export default function ServiceThankYouPage(
    props: ComponentProps<typeof ServiceThankYou>,
) {
    return (
        <>
            <Head title="Thank you">
                <meta name="robots" content="noindex" />
            </Head>
            <ServiceThankYou {...props} />
        </>
    );
}

ServiceThankYouPage.layout = (page: ReactNode) => page;
