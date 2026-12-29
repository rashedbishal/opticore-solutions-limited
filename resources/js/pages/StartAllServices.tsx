import type { ComponentProps, ReactNode } from 'react';
import { Head } from '@inertiajs/react';
import AllServices from '@/start-services/AllServices';

/** Where the home page's Skip and Continue lead. No site header or footer. */
export default function StartAllServicesPage(
    props: ComponentProps<typeof AllServices>,
) {
    return (
        <>
            <Head title="Services and pricing">
                <meta
                    name="description"
                    content="Every Opticore service in one place, with starting prices for companies and individuals."
                />
            </Head>
            <AllServices {...props} />
        </>
    );
}

StartAllServicesPage.layout = (page: ReactNode) => page;
