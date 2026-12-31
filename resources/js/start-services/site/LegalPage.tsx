/** Terms and Privacy: the sections as written, with a list of contents. */
import { Fold } from '@/components/UI/Fold';
import { Hero, SitePage } from './SitePage';

interface Section {
    id: string;
    title: string;
    body: string[];
}

export function LegalPage({
    title,
    sections,
}: {
    title: string;
    sections: Section[];
}) {
    const contents = (
        <ul>
            {sections.map((section) => (
                <li key={section.id}>
                    <a href={`#${section.id}`}>{section.title}</a>
                </li>
            ))}
        </ul>
    );

    return (
        <SitePage>
            <Hero kicker="Legal" title={title} />
            <div className="osp-legal">
                {/* a fixed list beside the text on a wide screen, a folding one above it otherwise */}
                <nav
                    className="osp-contents"
                    aria-label="Contents"
                    data-lenis-prevent
                >
                    <h2>Contents</h2>
                    {contents}
                </nav>
                <Fold className="osp-contents-fold" summary="Contents">
                    {contents}
                </Fold>
                <div className="osp-text">
                    {sections.map((section) => (
                        <section key={section.id} id={section.id}>
                            <h2>{section.title}</h2>
                            {section.body.map((paragraph) => (
                                <p key={paragraph}>{paragraph}</p>
                            ))}
                        </section>
                    ))}
                </div>
            </div>
        </SitePage>
    );
}
