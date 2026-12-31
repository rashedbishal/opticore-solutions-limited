import type { Member } from '@/start-services/site/TeamSlider';
import type { ReactNode } from 'react';
import { Head } from '@inertiajs/react';
import mdImage from '@/images/md-portrait-cutout.webp';
import { SitePage } from '@/start-services/site/SitePage';
import { TeamSlider } from '@/start-services/site/TeamSlider';

interface AboutPage {
    kicker: string | null;
    heading: string;
    md: {
        kicker: string | null;
        heading: string;
        quote: string | null;
        paragraphs: string[];
        name: string;
        title: string | null;
        image: string | null;
    };
    team: Member[];
}

export default function About({ page }: { page: AboutPage }) {
    const { md, team } = page;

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
                <section
                    className="osp-identity"
                    aria-labelledby="identity-title"
                >
                    {page.kicker && <p className="osd-kicker">{page.kicker}</p>}
                    <h1 id="identity-title">{page.heading}</h1>
                </section>

                <section className="osp-md" aria-label={md.heading}>
                    <div className="osp-md-words">
                        <blockquote>
                            {[md.quote, ...md.paragraphs].map(
                                (paragraph) =>
                                    paragraph && (
                                        <p key={paragraph}>{paragraph}</p>
                                    ),
                            )}
                        </blockquote>
                    </div>
                    <p className="osp-md-sign">
                        <b>{md.name}</b>
                        {md.title}
                    </p>
                    {/* the built-in portrait is cut out; an uploaded photo keeps its ground, so its edges fade */}
                    <img
                        src={md.image ?? mdImage}
                        data-photo={md.image ? true : undefined}
                        alt={md.name}
                        width={640}
                        height={800}
                        decoding="async"
                    />
                </section>

                {team.length > 0 && <TeamSlider team={team} />}
            </SitePage>
        </>
    );
}

About.layout = (page: ReactNode) => page;
