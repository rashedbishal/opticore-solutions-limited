import type { ReactNode } from 'react';
import { Head, Link } from '@inertiajs/react';
import { useState } from 'react';
import { Hero, SitePage } from '@/start-services/site/SitePage';

interface Post {
    id: string;
    slug: string;
    title: string;
    excerpt: string;
    category: string;
    image: string;
    publishedAt: string;
    readTime: string;
}

export default function BlogIndex({
    dbBlogs = [],
    categories = [],
}: {
    dbBlogs?: Post[];
    categories?: string[];
}) {
    const [active, setActive] = useState('All');
    const posts =
        active === 'All'
            ? dbBlogs
            : dbBlogs.filter((post) => post.category === active);

    return (
        <>
            <Head title="Blog">
                <meta
                    name="description"
                    content="Read the latest insights on design, tech, and marketing from the Opticore team."
                />
            </Head>

            <SitePage>
                <Hero kicker="Blog" title="Notes from the studio">
                    Design, technology and growth, from the Opticore team.
                </Hero>

                <div>
                    <div
                        className="osp-filter"
                        role="group"
                        aria-label="Filter by category"
                    >
                        {['All', ...categories].map((category) => (
                            <button
                                key={category}
                                type="button"
                                aria-pressed={active === category}
                                onClick={() => setActive(category)}
                            >
                                {category}
                            </button>
                        ))}
                    </div>

                    {posts.length > 0 ? (
                        <ul className="osp-posts">
                            {posts.map((post) => (
                                <li key={post.id}>
                                    <Link
                                        href={`/old-web/blog/${post.slug}`}
                                        className="osp-post"
                                    >
                                        <img
                                            src={post.image}
                                            alt=""
                                            loading="lazy"
                                            decoding="async"
                                        />
                                        <div>
                                            <p className="osd-kicker">
                                                {post.category}
                                            </p>
                                            <h2>{post.title}</h2>
                                            <p>{post.excerpt}</p>
                                            <p className="osp-meta">
                                                {post.publishedAt} ·{' '}
                                                {post.readTime}
                                            </p>
                                        </div>
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <p className="osp-tile osp-empty" role="status">
                            {active === 'All'
                                ? 'No posts yet. Please check back soon.'
                                : 'No posts found in this category.'}
                        </p>
                    )}
                </div>
            </SitePage>
        </>
    );
}

BlogIndex.layout = (page: ReactNode) => page;
