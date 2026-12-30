import type { ReactNode } from 'react';
import { Head } from '@inertiajs/react';
import { LegalPage } from '@/start-services/site/LegalPage';

export default function TermsConditions({
    sections,
}: {
    sections: { id: string; title: string; body: string[] }[];
}) {
    return (
        <>
            <Head>
                <title>Terms & Conditions</title>
                <meta
                    name="description"
                    content="Read the terms and conditions for Opticore Solutions Limited"
                />
                <meta
                    property="og:title"
                    content="Terms & Conditions — Opticore Solutions Limited"
                />
            </Head>
            <LegalPage title="Terms & Conditions" sections={sections} />
        </>
    );
}

TermsConditions.layout = (page: ReactNode) => page;
