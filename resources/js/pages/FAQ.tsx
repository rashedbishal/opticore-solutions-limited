import type { ReactNode } from 'react';
import { Head } from '@inertiajs/react';
import { Plus } from 'lucide-react';
import { Fold } from '@/components/UI/Fold';
import { faqItems } from '@/lib/site';
import { Hero, SitePage } from '@/start-services/site/SitePage';

interface FaqItem {
    question: string;
    answer: string;
}

export default function FAQ({ faqs = [] }: { faqs?: FaqItem[] }) {
    const visibleFaqs = faqs.length > 0 ? faqs : faqItems;

    return (
        <>
            <Head>
                <title>FAQ</title>
                <meta
                    name="description"
                    content="Answers to common questions about Opticore Solutions Limited services, process, pricing, revisions, delivery, and hiring."
                />
                <meta
                    property="og:title"
                    content="FAQ - Opticore Solutions Limited"
                />
            </Head>

            <SitePage>
                <Hero kicker="FAQ" title="Frequently asked questions">
                    Everything clients usually want to know before the first
                    brief, call, or kickoff.
                </Hero>

                <div className="osp-faq osp-narrow">
                    {visibleFaqs.map((item, index) => (
                        <Fold
                            key={item.question}
                            group="faq"
                            defaultOpen={index === 0}
                            summary={
                                <>
                                    {item.question}
                                    <Plus aria-hidden="true" />
                                </>
                            }
                        >
                            <p>{item.answer}</p>
                        </Fold>
                    ))}
                </div>
            </SitePage>
        </>
    );
}

FAQ.layout = (page: ReactNode) => page;
