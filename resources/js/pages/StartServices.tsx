import type { ReactNode } from 'react';
import { Head } from '@inertiajs/react';
import StartServices from '@/start-services/StartServices';

/** Where "Start now" → Company / Individual leads: the whole window, without the site's header or footer. */
export default function StartServicesPage() {
    return (
        <>
            <Head title="Our services">
                <meta
                    name="description"
                    content="Choose the service you need from Opticore Solutions and see what it covers."
                />
            </Head>
            <StartServices />
        </>
    );
}

StartServicesPage.layout = (page: ReactNode) => page;
