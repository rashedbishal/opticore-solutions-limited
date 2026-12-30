/**
 * Other posts beside an article: the same category first, then the newest. The
 * post page is only given its own post, so these come from the blog page's data,
 * asked for after the article is on screen.
 */
import { Link, usePage } from '@inertiajs/react';
import { useEffect, useState } from 'react';

interface Post {
    slug: string;
    title: string;
    category: string;
    publishedAt: string;
    image: string;
}

export function RelatedPosts({
    current,
    category,
}: {
    current: string;
    category: string;
}) {
    const { version } = usePage();
    const [posts, setPosts] = useState<Post[]>([]);

    useEffect(() => {
        const asked = new AbortController();

        fetch('/blogs', {
            signal: asked.signal,
            headers: {
                'X-Inertia': 'true',
                'X-Inertia-Version': version ?? '',
                'X-Requested-With': 'XMLHttpRequest',
            },
        })
            .then((response) => (response.ok ? response.json() : null))
            .then((page) => {
                const others: Post[] = (page?.props?.dbBlogs ?? []).filter(
                    (post: Post) => post.slug !== current,
                );
                others.sort(
                    (a, b) =>
                        Number(b.category === category) -
                        Number(a.category === category),
                );
                setPosts(others.slice(0, 4));
            })
            // the article reads fine without them
            .catch(() => {});

        return () => asked.abort();
    }, [current, category, version]);

    if (posts.length === 0) {
        return null;
    }

    return (
        <aside className="osp-related" aria-labelledby="related-title">
            <h2 id="related-title">Related posts</h2>
            <ul>
                {posts.map((post) => (
                    <li key={post.slug}>
                        <Link href={`/blog/${post.slug}`}>
                            <img
                                src={post.image}
                                alt=""
                                loading="lazy"
                                decoding="async"
                            />
                            <span>
                                <b>{post.title}</b>
                                <span className="osp-meta">
                                    {post.publishedAt}
                                </span>
                            </span>
                        </Link>
                    </li>
                ))}
            </ul>
        </aside>
    );
}
