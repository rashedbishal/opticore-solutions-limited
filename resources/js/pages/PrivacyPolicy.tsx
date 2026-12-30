import type { ReactNode } from 'react';
import { Head } from '@inertiajs/react';
import { LegalPage } from '@/start-services/site/LegalPage';

interface Section {
    id: string;
    title: string;
    body: string[];
}

// Shown only while the assistant answers clients (AI-02).
const AI_SECTION = {
    id: 'automated-chat-replies',
    title: 'Automated Replies in Client Chat',
    body: [
        'Some replies in your client chat are written by an automated assistant. To write them, the text of your chat messages is sent to Google, which provides the AI service. Files, briefs and other uploads are not sent.',
        'A member of our team takes over when you ask for a person.',
    ],
};

export default function PrivacyPolicy({
    sections: written,
    aiChat = false,
}: {
    sections: Section[];
    aiChat?: boolean;
}) {
    const sections = aiChat ? [...written, AI_SECTION] : written;

    return (
        <>
            <Head>
                <title>Privacy Policy</title>
                <meta
                    name="description"
                    content="Read the privacy policy for Opticore Solutions Limited"
                />
                <meta
                    property="og:title"
                    content="Privacy Policy — Opticore Solutions Limited"
                />
            </Head>
            <LegalPage title="Privacy Policy" sections={sections} />
        </>
    );
}

PrivacyPolicy.layout = (page: ReactNode) => page;
