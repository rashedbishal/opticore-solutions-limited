import type { ComponentProps, ReactNode } from 'react';
import { Head } from '@inertiajs/react';
import ServiceCheckout from '@/start-services/ServiceCheckout';

/** The checkout of one service: the whole window, without the site's header or footer. */
export default function ServiceCheckoutPage(
    props: ComponentProps<typeof ServiceCheckout>,
) {
    return (
        <>
            <Head title={`Checkout · ${props.item.service}`}>
                <meta name="robots" content="noindex" />
            </Head>
            <ServiceCheckout {...props} />
        </>
    );
}

ServiceCheckoutPage.layout = (page: ReactNode) => page;
