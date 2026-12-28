import type { ReactNode } from 'react';
import { router, useForm } from '@inertiajs/react';
import { QUIET_SMALL } from '@/cms-glass/buttons';
import { SaveAction } from '@/components/Admin/RowActions';
import AdminLayout from '@/components/Layout/AdminLayout';
import { ask } from '@/lib/ask';

interface Template {
    key: string;
    name: string;
    subject: string;
    headline: string;
    body: string;
    placeholders: string[];
    changed: boolean;
}

const FIELD =
    'mt-1 block w-full rounded-lg border border-white/8 bg-white/4 px-3 py-2 text-sm text-white';

function Editor({ template }: { template: Template }) {
    const form = useForm({
        subject: template.subject,
        headline: template.headline,
        body: template.body,
    });
    const url = `/admin/configuration/messages/${template.key}`;

    return (
        <form
            onSubmit={(e) => {
                e.preventDefault();
                form.put(url, { preserveScroll: true });
            }}
            className="space-y-3 rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-5 text-sm text-zinc-300"
        >
            <h2 className="text-lg font-bold text-white">{template.name}</h2>
            <p className="text-xs text-zinc-500">
                You can use: {template.placeholders.join(' ')}
            </p>
            <label className="block">
                Subject
                <input
                    value={form.data.subject}
                    onChange={(e) => form.setData('subject', e.target.value)}
                    className={FIELD}
                />
            </label>
            <label className="block">
                Heading
                <input
                    value={form.data.headline}
                    onChange={(e) => form.setData('headline', e.target.value)}
                    className={FIELD}
                />
            </label>
            <label className="block">
                Message (one line per paragraph)
                <textarea
                    rows={3}
                    value={form.data.body}
                    onChange={(e) => form.setData('body', e.target.value)}
                    className={FIELD}
                />
            </label>
            {Object.values(form.errors).map((message) => (
                <p key={message} className="text-xs text-red-400">
                    {message}
                </p>
            ))}
            <SaveAction
                label="Save"
                disabled={form.processing || !form.isDirty}
            />
            {template.changed && (
                <button
                    type="button"
                    onClick={async () =>
                        (await ask('Use the standard wording again?', {
                            detail: 'Your own wording of this email is lost.',
                            yes: 'Use the standard wording',
                            danger: true,
                        })) &&
                        router.delete(url, {
                            onSuccess: () => router.visit(window.location.href),
                        })
                    }
                    className={`${QUIET_SMALL} ml-3`}
                >
                    Use the standard wording
                </button>
            )}
        </form>
    );
}

export default function Messages({ templates }: { templates: Template[] }) {
    return (
        <div className="mx-auto max-w-3xl space-y-5">
            <h1 className="text-2xl font-bold text-white">Email wording</h1>

            <p className="text-sm text-zinc-400">
                These are the emails clients receive. The buttons and links in
                them stay as they are.
            </p>
            {templates.map((template) => (
                <Editor key={template.key} template={template} />
            ))}
        </div>
    );
}

Messages.layout = (page: ReactNode) => (
    <AdminLayout title="Email wording">{page}</AdminLayout>
);
