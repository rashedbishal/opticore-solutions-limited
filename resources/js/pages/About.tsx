import type { ReactNode } from 'react';
import { Head } from '@inertiajs/react';
import { Handshake, Lightbulb, ShieldCheck, Trophy } from 'lucide-react';
import { Ask, Hero, SitePage } from '@/start-services/site/SitePage';

const values = [
    {
        title: 'Innovation',
        description:
            'We embrace creativity, technology, and forward-thinking ideas to help businesses stay ahead in a changing digital landscape.',
        icon: Lightbulb,
    },
    {
        title: 'Excellence',
        description:
            'We maintain high standards in every project, ensuring professional quality, attention to detail, and consistent results.',
        icon: Trophy,
    },
    {
        title: 'Integrity',
        description:
            'Transparency, accountability, and trust guide every relationship we build with clients and partners.',
        icon: ShieldCheck,
    },
    {
        title: 'Partnership',
        description:
            'We believe long-term success is achieved through collaboration, communication, and shared goals.',
        icon: Handshake,
    },
];

const storySections = [
    {
        title: 'More Than a Service Provider',
        body: 'We work as an extension of our clients’ teams. By combining creativity, strategic thinking, and technical expertise, we help businesses solve challenges, improve visibility, and create long-term value.',
        perspective:
            'A vendor delivers what is asked. A partner asks what the business actually needs.',
    },
    {
        title: 'Creativity With Purpose',
        body: 'We believe creative work should serve a business objective. Every design, animation, campaign, and website is developed with clear goals, measurable outcomes, and user-focused experiences.',
        perspective:
            'Great design is judged by the outcome it drives, not just the reaction it gets.',
    },
    {
        title: 'Built for Growth',
        body: 'As industries evolve, so do we. Our team continuously develops new skills, embraces emerging technologies, and refines processes to deliver future-ready solutions for our clients.',
        perspective:
            'Staying relevant is not a one-time achievement. It is a habit we practice on every project.',
    },
];

const THEMES = ['lilac', 'sky', 'cloud'];

export default function About({
    credentials = [],
}: {
    credentials?: { title: string; body: string | null }[];
}) {
    return (
        <>
            <Head>
                <title>About Us</title>
                <meta
                    name="description"
                    content="Learn how Opticore Solutions Limited helps brands grow, earn trust, and stand apart through premium digital execution."
                />
                <meta
                    property="og:title"
                    content="About Us — Opticore Solutions Limited"
                />
            </Head>

            <SitePage>
                <Hero
                    kicker="About us"
                    title="Empowering businesses through creative excellence"
                >
                    Opticore Solutions Ltd. is a multidisciplinary creative and
                    digital solutions company helping businesses strengthen
                    brand perception, improve communication, and achieve
                    sustainable growth.
                </Hero>

                <section className="osp-tile" data-theme="blue">
                    <h2>What we do</h2>
                    <p>
                        From strategic graphic design and engaging video content
                        to immersive 3D visualization, digital marketing, and
                        high-performance web development, we create solutions
                        that combine creativity with measurable business impact.
                    </p>
                </section>

                <div className="osp-tiles">
                    {storySections.map((section, index) => (
                        <section
                            key={section.title}
                            className="osp-tile"
                            data-theme={THEMES[index % THEMES.length]}
                        >
                            <h2>{section.title}</h2>
                            <p>{section.body}</p>
                            <p className="osp-quote">{section.perspective}</p>
                        </section>
                    ))}
                </div>

                <section>
                    <h2 className="osp-head">How we work</h2>
                    <div className="osp-tiles" data-small>
                        {values.map(({ title, description, icon: Icon }) => (
                            <article key={title} className="osp-tile">
                                <Icon aria-hidden="true" />
                                <h3>{title}</h3>
                                <p>{description}</p>
                            </article>
                        ))}
                    </div>
                </section>

                {credentials.length > 0 && (
                    <div className="osp-tiles">
                        {credentials.map((c) => (
                            <div key={c.title} className="osp-tile">
                                <h3>{c.title}</h3>
                                {c.body && <p>{c.body}</p>}
                            </div>
                        ))}
                    </div>
                )}

                <Ask
                    title="Let’s shape the next version of your brand."
                    line="If you need sharper creative, more refined digital delivery, or a partner that can connect strategy with execution, Opticore is ready."
                />
            </SitePage>
        </>
    );
}

About.layout = (page: ReactNode) => page;
