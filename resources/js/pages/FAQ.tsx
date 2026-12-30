import type { ReactNode } from 'react';
import { Head } from '@inertiajs/react';
import { Plus } from 'lucide-react';
import { faqItems } from '@/lib/site';
import { Ask, Hero, SitePage } from '@/start-services/site/SitePage';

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
                    content="FAQ — Opticore Solutions Limited"
                />
            </Head>

            <SitePage>
                <Hero kicker="FAQ" title="Frequently asked questions">
                    Everything clients usually want to know before the first
                    brief, call, or kickoff.
                </Hero>

                <div className="osp-faq osp-narrow">
                    {visibleFaqs.map((item, index) => (
                        <details
                            key={item.question}
                            name="faq"
                            open={index === 0}
                        >
                            <summary>
                                {item.question}
                                <Plus aria-hidden="true" />
                            </summary>
                            <p>{item.answer}</p>
                        </details>
                    ))}
                </div>

                <Ask
                    title="Still have a question?"
                    line="Tell us about your project and we’ll help you choose the right service."
                />
            </SitePage>
        </>
    );
}

FAQ.layout = (page: ReactNode) => page;
