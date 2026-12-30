import type { Member } from '@/start-services/site/TeamSlider';
import type { ReactNode } from 'react';
import { Head } from '@inertiajs/react';
import mdImage from '@/images/md-portrait.webp';
import { SitePage } from '@/start-services/site/SitePage';
import { TeamSlider } from '@/start-services/site/TeamSlider';

// TO FILL BEFORE PUBLISHING: the 15 team members, with their real names,
// roles and photos (`photo: '/images/team/….webp'`).
const team: Member[] = Array.from({ length: 15 }, (_, index) => ({
    name: `Team member ${index + 1}`,
    role: 'Role to be added',
}));

export default function About() {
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
                    <p className="osd-kicker">Who we are</p>
                    <h1 id="identity-title">
                        A creative and digital studio that helps businesses look
                        sharper, speak clearer and keep growing.
                    </h1>
                </section>

                <section className="osp-md" aria-labelledby="md-title">
                    <figure>
                        <div>
                            <img
                                src={mdImage}
                                alt="Md. Asaduzzaman"
                                width={640}
                                height={800}
                            />
                        </div>
                        <figcaption>
                            <b>Md. Asaduzzaman</b>
                            Managing Director, Opticore Solutions Ltd.
                        </figcaption>
                    </figure>
                    <div>
                        <p className="osd-kicker">
                            A message from our Managing Director
                        </p>
                        <h2 id="md-title">
                            Vision for excellence, commitment to growth
                        </h2>
                        <blockquote>
                            Success in today’s world is shaped not only by
                            products and services but by how effectively
                            businesses communicate, connect, and create
                            meaningful experiences.
                        </blockquote>
                        <p>
                            At Opticore Solutions Ltd., our vision is to bridge
                            creativity, technology, and strategic thinking to
                            help organizations grow with confidence in an
                            increasingly competitive marketplace.
                        </p>
                        <p>
                            Since our founding in 2024, we have partnered with
                            businesses across multiple industries, delivering
                            solutions in graphic design, video production, 3D
                            visualization, digital marketing, and web
                            development.
                        </p>
                        <p>
                            We believe exceptional creative work should do more
                            than look impressive. It should build trust,
                            strengthen market positioning, and contribute
                            directly to business objectives.
                        </p>
                        <p>
                            Our commitment remains clear: deliver quality,
                            embrace innovation, and create measurable value for
                            every client we serve.
                        </p>
                    </div>
                </section>

                <TeamSlider team={team} />
            </SitePage>
        </>
    );
}

About.layout = (page: ReactNode) => page;
