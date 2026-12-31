import type { ReactNode } from 'react';
import { Head, Link } from '@inertiajs/react';
import DOMPurify from 'dompurify';
import { ArrowLeft } from 'lucide-react';
import { useSyncExternalStore } from 'react';
import { FacebookIcon, XIcon } from '@/components/UI/SocialIcons';
import { RelatedPosts } from '@/start-services/site/RelatedPosts';
import { Hero, SitePage } from '@/start-services/site/SitePage';

// A video the CMS editor put in a post is a YouTube frame: those are kept, every other frame is removed.
const YOUTUBE_EMBED =
    /^https:\/\/(www\.)?youtube(-nocookie)?\.com\/embed\/[A-Za-z0-9_-]{6,20}(\?[A-Za-z0-9_=&%.-]*)?$/;

function cleanPostHtml(html: string): string {
    DOMPurify.addHook('afterSanitizeAttributes', (node) => {
        if (
            node.nodeName === 'IFRAME' &&
            !YOUTUBE_EMBED.test(node.getAttribute('src') ?? '')
        ) {
            node.remove();
        }

        if (node.nodeName === 'A' && node.getAttribute('target')) {
            node.setAttribute('rel', 'noopener noreferrer');
        }
    });

    try {
        return DOMPurify.sanitize(html, {
            ADD_TAGS: ['iframe'],
            ADD_ATTR: ['allowfullscreen', 'target'],
        });
    } finally {
        DOMPurify.removeAllHooks();
    }
}

interface BlogShowProps {
    dbBlog?: any;
}

export default function BlogShow({ dbBlog }: BlogShowProps) {
    const post = dbBlog;

    // DOMPurify needs a real DOM (`window`), which Inertia's Node SSR pass does
    // not have: nothing is rendered there, never the unsanitized HTML. The
    // first render in the browser must match that, or React keeps the server's
    // empty body, so the content arrives in the render right after hydration.
    const inBrowser = useSyncExternalStore(
        () => () => {},
        () => true,
        () => false,
    );
    const sanitizedContent = inBrowser
        ? cleanPostHtml(post?.content ?? '')
        : '';

    const handleShare = (platform: 'facebook' | 'twitter') => {
        const url = encodeURIComponent(window.location.href);
        const title = encodeURIComponent(post?.title || '');

        if (platform === 'facebook') {
            window.open(
                `https://www.facebook.com/sharer/sharer.php?u=${url}`,
                '_blank',
                'width=600,height=400',
            );
        } else if (platform === 'twitter') {
            window.open(
                `https://twitter.com/intent/tweet?url=${url}&text=${title}`,
                '_blank',
                'width=600,height=400',
            );
        }
    };

    if (!post) {
        return (
            <SitePage>
                <Hero kicker="Blog" title="Post not found">
                    <Link href="/blogs">Return to the blog</Link>
                </Hero>
            </SitePage>
        );
    }

    const shareUrl = typeof window !== 'undefined' ? window.location.href : '';

    return (
        <>
            <Head title={post.title}>
                {/* Meta description is head-only; the excerpt stays the visible intro. */}
                <meta
                    name="description"
                    content={post.metaDescription || post.excerpt}
                />
                <meta property="og:type" content="article" />
                <meta property="og:title" content={post.title} />
                <meta property="og:description" content={post.excerpt} />
                <meta property="og:image" content={post.image} />
                {shareUrl && <meta property="og:url" content={shareUrl} />}
                <meta
                    property="og:site_name"
                    content="Opticore Solutions Limited"
                />
                <meta name="twitter:card" content="summary_large_image" />
                <meta name="twitter:title" content={post.title} />
                <meta name="twitter:description" content={post.excerpt} />
                <meta name="twitter:image" content={post.image} />
            </Head>

            <SitePage>
                <div className="osp-story">
                    <article className="osp-article">
                        <img
                            className="osp-cover"
                            src={post.image}
                            alt={post.imageAlt || post.title}
                            decoding="async"
                        />
                        <header className="osp-read">
                            <Link href="/blogs" className="osp-backlink">
                                <ArrowLeft aria-hidden="true" />
                                Back to Blog
                            </Link>
                            <p className="osd-kicker">{post.category}</p>
                            <h1>{post.title}</h1>
                            <p className="osp-meta">
                                {post.author} · {post.publishedAt}
                                {post.updatedAt &&
                                    ` · Updated ${post.updatedAt}`}{' '}
                                · {post.readTime}
                            </p>
                        </header>
                        <div className="osp-read">
                            {post.excerpt && (
                                <p className="osp-standfirst">{post.excerpt}</p>
                            )}
                            <div
                                className="osp-body"
                                dangerouslySetInnerHTML={{
                                    __html: sanitizedContent,
                                }}
                            />
                            <div className="osp-share">
                                <b>Share</b>
                                <button
                                    type="button"
                                    aria-label="Share on Facebook"
                                    onClick={() => handleShare('facebook')}
                                >
                                    <FacebookIcon aria-hidden="true" />
                                </button>
                                <button
                                    type="button"
                                    aria-label="Share on X (Twitter)"
                                    onClick={() => handleShare('twitter')}
                                >
                                    <XIcon aria-hidden="true" />
                                </button>
                            </div>
                        </div>
                    </article>
                    <RelatedPosts
                        key={post.slug}
                        current={post.slug}
                        category={post.category}
                    />
                </div>
            </SitePage>
        </>
    );
}

BlogShow.layout = (page: ReactNode) => page;
