import type { ComponentProps, ReactNode } from 'react';
import { Head } from '@inertiajs/react';
import ServiceDetail from '@/start-services/ServiceDetail';

/** One sub service under Start Now: what it is, and its packages. No site header or footer. */
export default function StartServiceDetailPage(
    props: ComponentProps<typeof ServiceDetail>,
) {
    return (
        <>
            <Head title={`${props.service.name} · ${props.category.name}`}>
                <meta name="description" content={props.service.line} />
            </Head>
            <ServiceDetail
                key={`${props.category.slug}/${props.service.slug}`}
                {...props}
            />
        </>
    );
}

StartServiceDetailPage.layout = (page: ReactNode) => page;
