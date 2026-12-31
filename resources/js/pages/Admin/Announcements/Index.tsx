import type { ReactNode } from 'react';
import { useForm } from '@inertiajs/react';
import GlassSelect from '@/cms-glass/GlassSelect';
import AdminLayout from '@/components/Layout/AdminLayout';
import CharacterCount from '@/components/UI/CharacterCount';
import {
    BODY_MAX,
    TARGETS_MAX,
    TITLE_MAX,
    countCharacters,
    textProblem,
} from '@/lib/announcement';
import adminRoutes from '@/routes/admin';

const INPUT =
    'w-full rounded-lg border border-white/8 bg-white/4 px-3 py-2 text-sm text-white outline-none focus:border-violet-500/50';
const CARD = 'rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-6';

/** The audiences that need names ticked, and what they are called. */
const PICKS: Record<string, { one: string; many: string } | undefined> = {
    departments: { one: 'department', many: 'departments' },
    people: { one: 'person', many: 'people' },
    client_list: { one: 'client', many: 'clients' },
};

interface Props {
    departments: { id: number; name: string }[];
    employees: { id: number; name: string }[];
    clients: { id: number; name: string }[];
    can_target: boolean;
    announcements: {
        id: number;
        title: string;
        body: string;
        audience: string;
        sender: string;
        sent: string;
        recipients: number;
        reads: number | null;
    }[];
}

export default function AnnouncementsIndex({
    departments,
    employees,
    clients,
    can_target,
    announcements,
}: Props) {
    const form = useForm({
        title: '',
        body: '',
        audience: 'all',
        department_id: '',
        target_ids: [] as number[],
        track_reads: true,
    });
    const errors = form.errors as Record<string, string | undefined>;
    const problem = (key: string, text = errors[key]) =>
        text && (
            <p role="alert" className="mt-1 w-full text-sm text-red-400">
                {text}
            </p>
        );

    const { title, body, audience, target_ids: picked } = form.data;
    const picks = PICKS[audience];
    // everything the server would refuse, said before it is sent
    const missing =
        textProblem(title, body) ??
        (audience === 'department' && !form.data.department_id
            ? 'Choose a department.'
            : picks && picked.length === 0
              ? `Pick at least one ${picks.one}.`
              : picks && picked.length > TARGETS_MAX
                ? `Pick at most ${TARGETS_MAX} ${picks.many}.`
                : null);

    return (
        <div className="mx-auto max-w-3xl space-y-6">
            <h1 className="text-2xl font-bold text-white">Announcements</h1>

            <form
                onSubmit={(e) => {
                    e.preventDefault();
                    form.post(adminRoutes.announcements.store.url(), {
                        preserveScroll: true,
                        onSuccess: () =>
                            form.reset('title', 'body', 'target_ids'),
                    });
                }}
                className={`${CARD} space-y-3`}
            >
                <div>
                    <label
                        htmlFor="title"
                        className="mb-1 block text-sm text-zinc-300"
                    >
                        Title
                    </label>
                    <input
                        id="title"
                        value={form.data.title}
                        onChange={(e) => {
                            form.setData('title', e.target.value);
                            form.clearErrors('title');
                        }}
                        aria-invalid={
                            !!errors.title || countCharacters(title) > TITLE_MAX
                        }
                        aria-describedby="title-count"
                        className={INPUT}
                    />
                    <CharacterCount
                        id="title-count"
                        text={title}
                        max={TITLE_MAX}
                        className="text-zinc-400"
                    />
                    {problem('title')}
                </div>
                <div>
                    <label
                        htmlFor="body"
                        className="mb-1 block text-sm text-zinc-300"
                    >
                        Message
                    </label>
                    <textarea
                        id="body"
                        rows={4}
                        value={form.data.body}
                        onChange={(e) => {
                            form.setData('body', e.target.value);
                            form.clearErrors('body');
                        }}
                        aria-invalid={
                            !!errors.body || countCharacters(body) > BODY_MAX
                        }
                        aria-describedby="body-count"
                        className={INPUT}
                    />
                    <CharacterCount
                        id="body-count"
                        text={body}
                        max={BODY_MAX}
                        className="text-zinc-400"
                    />
                    {problem('body')}
                </div>
                <div className="flex flex-wrap items-center gap-4 text-sm text-zinc-300">
                    <label>
                        To{' '}
                        <GlassSelect
                            value={form.data.audience}
                            onChange={(e) => {
                                // the ticks belong to one list: a department's number is somebody else's in another
                                form.setData({
                                    ...form.data,
                                    audience: e.target.value,
                                    target_ids: [],
                                });
                                form.clearErrors();
                            }}
                            className="rounded-lg border border-white/8 bg-white/4 px-2 py-1.5"
                        >
                            <option value="all">Everyone</option>
                            <option value="department">One department</option>
                            {can_target && (
                                <>
                                    <option value="departments">
                                        Several departments
                                    </option>
                                    <option value="people">
                                        Chosen people
                                    </option>
                                    <option value="team_leaders">
                                        All Team Leaders
                                    </option>
                                    <option value="clients">All clients</option>
                                    <option value="client_list">
                                        Chosen clients
                                    </option>
                                </>
                            )}
                        </GlassSelect>
                    </label>
                    {form.data.audience === 'department' && (
                        <GlassSelect
                            aria-label="Department"
                            value={form.data.department_id}
                            onChange={(e) =>
                                form.setData('department_id', e.target.value)
                            }
                            className="rounded-lg border border-white/8 bg-white/4 px-2 py-1.5"
                        >
                            <option value="">Choose…</option>
                            {departments.map((d) => (
                                <option key={d.id} value={d.id}>
                                    {d.name}
                                </option>
                            ))}
                        </GlassSelect>
                    )}
                    {form.data.audience === 'department' &&
                        problem('department_id')}
                    {picks && (
                        <fieldset className="max-h-48 w-full overflow-y-auto rounded-lg border border-white/8 p-2">
                            <legend className="px-1 text-xs text-zinc-400">
                                Pick {picks.many} · {picked.length} chosen
                            </legend>
                            {(form.data.audience === 'departments'
                                ? departments
                                : form.data.audience === 'client_list'
                                  ? clients
                                  : employees
                            ).map((o) => (
                                <label
                                    key={o.id}
                                    className="flex items-center gap-2 py-0.5"
                                >
                                    <input
                                        type="checkbox"
                                        checked={form.data.target_ids.includes(
                                            o.id,
                                        )}
                                        onChange={(e) =>
                                            form.setData(
                                                'target_ids',
                                                e.target.checked
                                                    ? [
                                                          ...form.data
                                                              .target_ids,
                                                          o.id,
                                                      ]
                                                    : form.data.target_ids.filter(
                                                          (id) => id !== o.id,
                                                      ),
                                            )
                                        }
                                    />
                                    {o.name}
                                </label>
                            ))}
                        </fieldset>
                    )}
                    {problem(
                        'target_ids',
                        errors.target_ids ??
                            Object.entries(errors).find(([key]) =>
                                key.startsWith('target_ids.'),
                            )?.[1],
                    )}
                    <label className="flex items-center gap-2">
                        <input
                            type="checkbox"
                            checked={form.data.track_reads}
                            onChange={(e) =>
                                form.setData('track_reads', e.target.checked)
                            }
                        />
                        Track who read it
                    </label>
                </div>
                {problem('audience')}
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                    <button
                        type="submit"
                        disabled={form.processing || missing !== null}
                        aria-describedby="send-hint"
                        className="rounded-lg border border-violet-400/30 bg-violet-600 px-5 py-2 text-sm font-semibold text-white disabled:opacity-50"
                    >
                        {form.processing ? 'Sending…' : 'Send'}
                    </button>
                    <p
                        id="send-hint"
                        role="status"
                        className="text-sm text-zinc-400"
                    >
                        {missing}
                    </p>
                </div>
            </form>

            <ul className="space-y-3">
                {announcements.map((a) => (
                    <li key={a.id} className={CARD}>
                        <p className="font-bold text-white">{a.title}</p>
                        <p className="mt-1 text-sm whitespace-pre-line text-zinc-300">
                            {a.body}
                        </p>
                        <p className="mt-2 text-xs text-zinc-500">
                            {a.sent} · from {a.sender} · to {a.audience} (
                            {a.recipients})
                            {a.reads !== null && ` · read by ${a.reads}`}
                        </p>
                    </li>
                ))}
            </ul>
        </div>
    );
}

AnnouncementsIndex.layout = (page: ReactNode) => (
    <AdminLayout title="Announcements">{page}</AdminLayout>
);
