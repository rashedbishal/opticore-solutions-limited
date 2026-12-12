import type { FormEventHandler, ReactNode } from 'react';
import { Link, useForm } from '@inertiajs/react';
import { Save, X, Loader2 } from 'lucide-react';
import { useState } from 'react';
import GlassSelect from '@/cms-glass/GlassSelect';
import { CmsErrorDialog } from '@/components/Admin/CmsErrorDialog';
import AdminLayout from '@/components/Layout/AdminLayout';
import adminRoutes from '@/routes/admin';

interface Props {
    categories: string[];
}

export default function BlogCreate({ categories }: Props) {
    const [errorMessages, setErrorMessages] = useState<string[]>([]);
    const { data, setData, post, processing } = useForm({
        title: '',
        category: categories[0] ?? '',
        excerpt: '',
        meta_description: '',
        content: '',
        author: '',
        read_time: '',
        image: null as File | null,
        image_alt: '',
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

        post(adminRoutes.blogs.store.url(), {
            onError: (errs) =>
                setErrorMessages(
                    Object.values(errs).filter(Boolean) as string[],
                ),
        });
    };

    return (
        <>
            <CmsErrorDialog
                messages={errorMessages}
                onClose={() => setErrorMessages([])}
            />
            <form onSubmit={submit} className="mx-auto max-w-6xl space-y-6">
                <div className="flex flex-col gap-6 lg:flex-row">
                    {/* Main Content Column */}
                    <div className="flex-1 space-y-6">
                        <div className="relative overflow-hidden rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-8 backdrop-blur-sm">
                            <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-violet-500/40 to-transparent" />
                            <div className="space-y-6">
                                <div>
                                    <label className="mb-1.5 block font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/70 uppercase">
                                        Post Title
                                    </label>
                                    <input
                                        aria-label="Post Title"
                                        type="text"
                                        value={data.title}
                                        onChange={(e) =>
                                            setData('title', e.target.value)
                                        }
                                        placeholder="Enter an engaging title..."
                                        className="block w-full rounded-lg border border-white/8 bg-white/4 px-4 py-2.5 text-sm text-white placeholder-white/20 transition-all outline-none focus:border-violet-500/50 focus:bg-violet-500/5"
                                    />
                                </div>

                                <div>
                                    <label className="mb-1.5 block font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/70 uppercase">
                                        Excerpt
                                    </label>
                                    <textarea
                                        aria-label="Excerpt"
                                        value={data.excerpt}
                                        onChange={(e) =>
                                            setData('excerpt', e.target.value)
                                        }
                                        rows={3}
                                        placeholder="Brief summary of the article..."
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
                                            setData(
                                                'meta_description',
                                                e.target.value,
                                            )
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
                                        Full Content (HTML allowed)
                                    </label>
                                    <textarea
                                        aria-label="Full Content (HTML allowed)"
                                        value={data.content}
                                        onChange={(e) =>
                                            setData('content', e.target.value)
                                        }
                                        rows={18}
                                        placeholder="<p>Write your amazing content here...</p>"
                                        className="block w-full rounded-lg border border-white/8 bg-white/4 px-4 py-2.5 font-mono text-sm text-white placeholder-white/20 transition-all outline-none focus:border-violet-500/50 focus:bg-violet-500/5"
                                    ></textarea>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Sidebar Column */}
                    <div className="space-y-6 lg:w-80">
                        <div className="relative overflow-hidden rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-6 backdrop-blur-sm">
                            <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-violet-500/40 to-transparent" />
                            <div className="space-y-6">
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
                                        {categories.map((category) => (
                                            <option
                                                key={category}
                                                value={category}
                                            >
                                                {category}
                                            </option>
                                        ))}
                                    </GlassSelect>
                                </div>

                                <div>
                                    <label className="mb-1.5 block font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/70 uppercase">
                                        Author Name
                                    </label>
                                    <input
                                        aria-label="Author Name"
                                        type="text"
                                        value={data.author}
                                        onChange={(e) =>
                                            setData('author', e.target.value)
                                        }
                                        placeholder="e.g., John Doe"
                                        className="block w-full rounded-lg border border-white/8 bg-white/4 px-4 py-2.5 text-sm text-white placeholder-white/20 transition-all outline-none focus:border-violet-500/50 focus:bg-violet-500/5"
                                    />
                                </div>

                                <div>
                                    <label className="mb-1.5 block font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/70 uppercase">
                                        Read Time
                                    </label>
                                    <input
                                        aria-label="Read Time"
                                        type="text"
                                        value={data.read_time}
                                        onChange={(e) =>
                                            setData('read_time', e.target.value)
                                        }
                                        placeholder="e.g., 5 min read"
                                        className="block w-full rounded-lg border border-white/8 bg-white/4 px-4 py-2.5 text-sm text-white placeholder-white/20 transition-all outline-none focus:border-violet-500/50 focus:bg-violet-500/5"
                                    />
                                </div>

                                <div>
                                    <label className="mb-1.5 block font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/70 uppercase">
                                        Cover Image
                                    </label>
                                    <div className="rounded-lg border border-dashed border-white/10 bg-white/2 p-4 transition-colors hover:bg-white/4">
                                        <input
                                            type="file"
                                            onChange={(e) =>
                                                setData(
                                                    'image',
                                                    e.target.files?.[0] || null,
                                                )
                                            }
                                            className="block w-full rounded-lg border border-white/8 bg-white/4 px-4 py-2.5 text-sm text-zinc-400 outline-none file:mr-3 file:rounded-md file:border-0 file:bg-violet-600/80 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-violet-500"
                                        />
                                    </div>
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
                            </div>
                        </div>

                        <div className="flex flex-col gap-3">
                            <button
                                disabled={processing}
                                type="submit"
                                className="relative flex w-full items-center justify-center gap-2 overflow-hidden rounded-lg border border-violet-400/30 bg-gradient-to-br from-violet-600 via-violet-500 to-cyan-500 py-2.5 text-sm font-semibold text-white shadow-[0_0_22px_rgba(124,58,237,0.45),inset_0_1px_0_rgba(255,255,255,0.12)] transition-all before:pointer-events-none before:absolute before:inset-0 before:-translate-x-full before:-skew-x-12 before:bg-gradient-to-r before:from-transparent before:via-white/10 before:to-transparent before:transition-transform before:duration-500 hover:border-violet-400/50 hover:from-violet-500 hover:via-violet-400 hover:to-cyan-400 hover:shadow-[0_0_38px_rgba(124,58,237,0.65),inset_0_1px_0_rgba(255,255,255,0.2)] hover:before:translate-x-full disabled:opacity-50"
                            >
                                {processing ? (
                                    <>
                                        <Loader2 className="h-4 w-4 animate-spin" />{' '}
                                        Saving...
                                    </>
                                ) : (
                                    <>
                                        <Save className="h-4 w-4" /> Save Post
                                    </>
                                )}
                            </button>
                            <Link
                                href={adminRoutes.blogs.index.url()}
                                className="relative flex w-full items-center justify-center gap-2 overflow-hidden rounded-lg border border-white/10 bg-white/[0.04] py-2.5 text-sm font-medium text-zinc-300 transition-all before:pointer-events-none before:absolute before:inset-0 before:-translate-x-full before:-skew-x-12 before:bg-gradient-to-r before:from-transparent before:via-white/10 before:to-transparent before:transition-transform before:duration-500 hover:border-violet-500/25 hover:bg-violet-500/[0.08] hover:text-white hover:shadow-[0_0_14px_rgba(124,58,237,0.1)] hover:before:translate-x-full"
                            >
                                <X className="h-4 w-4" /> Cancel
                            </Link>
                        </div>
                    </div>
                </div>
            </form>
        </>
    );
}

BlogCreate.layout = (page: ReactNode) => (
    <AdminLayout title="Create Blog Post">{page}</AdminLayout>
);
