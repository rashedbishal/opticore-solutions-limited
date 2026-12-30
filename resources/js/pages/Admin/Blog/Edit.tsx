import type { FormEventHandler, ReactNode } from 'react';
import { useForm } from '@inertiajs/react';

import { useState } from 'react';
import GlassSelect from '@/cms-glass/GlassSelect';
import { CmsErrorDialog } from '@/components/Admin/CmsErrorDialog';
import { CancelAction, SaveAction } from '@/components/Admin/RowActions';
import AdminLayout from '@/components/Layout/AdminLayout';
import adminRoutes from '@/routes/admin';

export interface BlogData {
    version?: number;
    id: number;
    title: string;
    category: string;
    excerpt: string | null;
    meta_description: string | null;
    content: string;
    author: string | null;
    read_time: string | null;
    image: string | null;
    image_alt: string | null;
}

interface Props {
    blog: BlogData;
    categories: string[];
}

export function BlogForm({
    blog,
    categories,
    onDone,
}: Partial<Props> & { categories: string[]; onDone?: () => void }) {
    const isEditing = Boolean(blog);
    const [errorMessages, setErrorMessages] = useState<string[]>([]);
    const categoryOptions =
        blog && !categories.includes(blog.category)
            ? [blog.category, ...categories]
            : categories;
    const { data, setData, post, processing } = useForm({
        ...(isEditing ? { _method: 'PUT', _version: blog?.version ?? '' } : {}),
        title: blog?.title ?? '',
        category: blog?.category ?? categories[0] ?? '',
        excerpt: blog?.excerpt || '',
        meta_description: blog?.meta_description || '',
        content: blog?.content ?? '',
        author: blog?.author || '',
        read_time: blog?.read_time || '',
        image: null as File | null,
        image_alt: blog?.image_alt || '',
    });

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        const v: string[] = [];

        if (!data.title.trim()) {
            v.push('Post title is required.');
        }

        if (!data.content.trim()) {
            v.push('Post content is required.');
        }

        if (!data.meta_description.trim()) {
            v.push('Meta description is required.');
        }

        if (!data.author.trim()) {
            v.push('Author name is required.');
        }

        if (v.length > 0) {
            setErrorMessages(v);

            return;
        }

        post(
            isEditing
                ? adminRoutes.blogs.update.url(blog!.id)
                : adminRoutes.blogs.store.url(),
            {
                forceFormData: true,
                preserveScroll: true,
                onSuccess: () => onDone?.(),
                onError: (errs) =>
                    setErrorMessages(
                        Object.values(errs).filter(Boolean) as string[],
                    ),
            },
        );
    };

    return (
        <div className={onDone ? '' : 'mx-auto max-w-4xl'}>
            <CmsErrorDialog
                messages={errorMessages}
                onClose={() => setErrorMessages([])}
            />
            {!onDone && (
                <h1 className="mb-6 text-2xl font-bold text-white">
                    {isEditing ? 'Edit Blog Post' : 'Create Blog Post'}
                </h1>
            )}
            <div
                className={
                    onDone
                        ? ''
                        : 'relative overflow-hidden rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-6 backdrop-blur-sm'
                }
            >
                <form onSubmit={submit} className="space-y-6">
                    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                        <div>
                            <label className="mb-1.5 block font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/70 uppercase">
                                {isEditing ? 'Title' : 'Post Title'}
                            </label>
                            <input
                                aria-label="Title"
                                placeholder="Enter an engaging title..."
                                type="text"
                                value={data.title}
                                onChange={(e) =>
                                    setData('title', e.target.value)
                                }
                                className="block w-full rounded-lg border border-white/8 bg-white/4 px-4 py-2.5 text-sm text-white placeholder-white/20 transition-all outline-none focus:border-violet-500/50 focus:bg-violet-500/5"
                            />
                        </div>

                        <div>
                            <label className="mb-1.5 block font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/70 uppercase">
                                Category
                            </label>
                            <GlassSelect
                                aria-label="Category"
                                value={data.category}
                                onChange={(e) =>
                                    setData('category', e.target.value)
                                }
                                className="block w-full rounded-lg border border-white/8 bg-white/4 px-4 py-2.5 text-sm text-white placeholder-white/20 transition-all outline-none focus:border-violet-500/50 focus:bg-violet-500/5"
                            >
                                {categoryOptions.map((category) => (
                                    <option key={category} value={category}>
                                        {category}
                                    </option>
                                ))}
                            </GlassSelect>
                        </div>

                        <div>
                            <label className="mb-1.5 block font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/70 uppercase">
                                Author
                            </label>
                            <input
                                aria-label="Author"
                                placeholder="e.g., John Doe"
                                type="text"
                                value={data.author}
                                onChange={(e) =>
                                    setData('author', e.target.value)
                                }
                                className="block w-full rounded-lg border border-white/8 bg-white/4 px-4 py-2.5 text-sm text-white placeholder-white/20 transition-all outline-none focus:border-violet-500/50 focus:bg-violet-500/5"
                            />
                        </div>

                        <div>
                            <label className="mb-1.5 block font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/70 uppercase">
                                Read Time (e.g., "5 min read")
                            </label>
                            <input
                                aria-label='Read Time (e.g., "5 min read")'
                                type="text"
                                value={data.read_time}
                                onChange={(e) =>
                                    setData('read_time', e.target.value)
                                }
                                className="block w-full rounded-lg border border-white/8 bg-white/4 px-4 py-2.5 text-sm text-white placeholder-white/20 transition-all outline-none focus:border-violet-500/50 focus:bg-violet-500/5"
                            />
                        </div>
                    </div>

                    <div>
                        <label className="mb-1.5 block font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/70 uppercase">
                            Excerpt
                        </label>
                        <textarea
                            aria-label="Excerpt"
                            placeholder="Brief summary of the article..."
                            value={data.excerpt}
                            onChange={(e) => setData('excerpt', e.target.value)}
                            rows={3}
                            className="block w-full rounded-lg border border-white/8 bg-white/4 px-4 py-2.5 text-sm text-white placeholder-white/20 transition-all outline-none focus:border-violet-500/50 focus:bg-violet-500/5"
                        ></textarea>
                    </div>

                    <div>
                        <label className="mb-1.5 block font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/70 uppercase">
                            Meta Description (search results only)
                        </label>
                        <textarea
                            aria-label="Meta Description (search results only)"
                            value={data.meta_description}
                            onChange={(e) =>
                                setData('meta_description', e.target.value)
                            }
                            rows={2}
                            maxLength={255}
                            placeholder="Shown in Google results, not on the page (about 150–160 characters)..."
                            className="block w-full rounded-lg border border-white/8 bg-white/4 px-4 py-2.5 text-sm text-white placeholder-white/20 transition-all outline-none focus:border-violet-500/50 focus:bg-violet-500/5"
                        ></textarea>
                        <p className="mt-1 text-right font-mono text-[10px] text-white/30">
                            {data.meta_description.length}/255
                        </p>
                    </div>

                    <div>
                        <label className="mb-1.5 block font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/70 uppercase">
                            Content (HTML allowed)
                        </label>
                        <textarea
                            aria-label="Content (HTML allowed)"
                            value={data.content}
                            onChange={(e) => setData('content', e.target.value)}
                            rows={15}
                            className="block w-full rounded-lg border border-white/8 bg-white/4 px-4 py-2.5 font-mono text-sm text-white placeholder-white/20 transition-all outline-none focus:border-violet-500/50 focus:bg-violet-500/5"
                        ></textarea>
                    </div>

                    <div>
                        <label className="mb-1.5 block font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/70 uppercase">
                            Cover Image (Leave empty to keep current)
                        </label>
                        {blog?.image && (
                            <div className="mb-2">
                                <img
                                    src={blog.image}
                                    alt="Current"
                                    loading="lazy"
                                    decoding="async"
                                    className="h-auto w-48 rounded-lg border border-white/10 object-cover"
                                />
                            </div>
                        )}
                        <input
                            aria-label="Cover Image (Leave empty to keep current)"
                            type="file"
                            onChange={(e) =>
                                setData('image', e.target.files?.[0] || null)
                            }
                            className="block w-full rounded-lg border border-white/8 bg-white/4 px-4 py-2.5 text-sm text-zinc-400 outline-none file:mr-3 file:rounded-md file:border-0 file:bg-violet-600/80 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-violet-500"
                        />
                    </div>

                    <div>
                        <label className="mb-1.5 block font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/70 uppercase">
                            Image Alt Text
                        </label>
                        <input
                            aria-label="Image Alt Text"
                            type="text"
                            value={data.image_alt}
                            onChange={(e) =>
                                setData('image_alt', e.target.value)
                            }
                            maxLength={255}
                            placeholder="Describe the image (empty = post title)"
                            className="block w-full rounded-lg border border-white/8 bg-white/4 px-4 py-2.5 text-sm text-white placeholder-white/20 transition-all outline-none focus:border-violet-500/50 focus:bg-violet-500/5"
                        />
                    </div>

                    <div className="flex justify-end gap-4 border-t border-violet-500/10 pt-4">
                        {onDone ? (
                            <CancelAction onClick={onDone} label="Cancel" />
                        ) : (
                            <CancelAction
                                href={adminRoutes.blogs.index.url()}
                                label="Cancel"
                            />
                        )}
                        <SaveAction
                            label={isEditing ? 'Update Blog' : 'Save Post'}
                            disabled={processing}
                            processing={processing}
                        />
                    </div>
                </form>
            </div>
        </div>
    );
}

export default function BlogEdit({ blog, categories }: Props) {
    return <BlogForm blog={blog} categories={categories} />;
}

BlogEdit.layout = (page: ReactNode) => (
    <AdminLayout title="Edit Blog">{page}</AdminLayout>
);
