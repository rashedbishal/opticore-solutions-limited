import type { FormEventHandler, ReactNode } from 'react';
import { router, useForm } from '@inertiajs/react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { QUIET, QUIET_DANGER, QUIET_SMALL } from '@/cms-glass/buttons';
import { CmsDeleteDialog } from '@/components/Admin/CmsDeleteDialog';
import { CmsErrorDialog } from '@/components/Admin/CmsErrorDialog';
import { SaveAction } from '@/components/Admin/RowActions';
import StagedThumbnailInput from '@/components/Admin/StagedThumbnailInput';
import AdminLayout from '@/components/Layout/AdminLayout';

type MediaStatus = 'processing' | 'failed' | null;

interface Member {
    id: string | null;
    name: string;
    role: string;
    photo_url?: string | null;
    photo_status?: MediaStatus;
    photo_error?: string | null;
}

interface AboutContent {
    kicker: string | null;
    heading: string;
    md: {
        kicker: string | null;
        heading: string;
        quote: string | null;
        paragraphs: string[];
        name: string;
        title: string | null;
        image_url?: string | null;
        image_status?: MediaStatus;
        image_error?: string | null;
    };
    team: Member[];
}

interface Section {
    id?: string;
    title: string;
    body: string[];
}

interface PageState<T> {
    content: T;
    /** When the page was last saved: a save is refused if someone else changed it since. */
    version: number;
    saved: boolean;
}

interface Props {
    pages: {
        about: PageState<AboutContent>;
        privacy: PageState<{ sections: Section[] }>;
        terms: PageState<{ sections: Section[] }>;
    };
}

const INPUT =
    'block w-full rounded-lg border border-white/8 bg-white/4 px-4 py-2.5 text-sm text-white placeholder-white/20 transition-all outline-none focus:border-violet-500/50 focus:bg-violet-500/5';
const LABEL =
    'mb-1.5 block font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/70 uppercase';
const CARD =
    'relative overflow-hidden rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-6 backdrop-blur-sm sm:p-8';
const CARD_ACCENT =
    'pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-violet-500/40 to-transparent';
const TITLE = 'mb-5 text-sm font-semibold text-white';
const KEPT_UNTIL_SAVE = 'It is taken off the page when you press Save.';

const TABS = [
    { key: 'about', label: 'About Us' },
    { key: 'privacy', label: 'Privacy Policy' },
    { key: 'terms', label: 'Terms & Conditions' },
] as const;

type TabKey = (typeof TABS)[number]['key'];

function move<T>(list: T[], from: number, to: number): T[] {
    if (to < 0 || to >= list.length) {
        return list;
    }

    const next = [...list];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);

    return next;
}

/** "Are you sure?" before anything is taken out of a page: the same CMS dialog as every delete. */
function useAsk() {
    const [pending, setPending] = useState<{
        name: string;
        run: () => void;
    } | null>(null);

    const ask = (name: string, run: () => void) => setPending({ name, run });
    const dialog = (
        <CmsDeleteDialog
            open={pending !== null}
            name={pending?.name}
            message={KEPT_UNTIL_SAVE}
            onCancel={() => setPending(null)}
            onConfirm={() => {
                pending?.run();
                setPending(null);
            }}
        />
    );

    return { ask, dialog };
}

function Field({
    id,
    label,
    error,
    children,
}: {
    id: string;
    label: string;
    error?: string;
    children: ReactNode;
}) {
    return (
        <div>
            <label htmlFor={id} className={LABEL}>
                {label}
            </label>
            {children}
            {error && (
                <p role="alert" className="mt-1.5 text-xs text-red-300">
                    {error}
                </p>
            )}
        </div>
    );
}

function Picture({
    id,
    label,
    current,
    status,
    statusError,
    kind,
    staged,
    onStaged,
    onBusy,
    onError,
    onRemove,
    error,
}: {
    id: string;
    label: string;
    current: string | null | undefined;
    status?: MediaStatus;
    statusError?: string | null;
    kind: 'md' | 'team';
    staged: number | null;
    onStaged: (id: number | null) => void;
    onBusy: (busy: boolean) => void;
    onError: (message: string) => void;
    onRemove: () => void;
    error?: string;
}) {
    const [resetKey, setResetKey] = useState(0);
    const shown = current;

    return (
        <div>
            <label htmlFor={id} className={LABEL}>
                {label}
            </label>
            <div className="flex flex-wrap items-center gap-4">
                {shown ? (
                    <img
                        src={shown}
                        alt=""
                        className="h-20 w-16 rounded-lg border border-white/10 object-cover"
                    />
                ) : (
                    <span className="flex h-20 w-16 items-center justify-center rounded-lg border border-dashed border-white/15 text-[10px] text-white/40">
                        None
                    </span>
                )}
                <div className="space-y-2">
                    <StagedThumbnailInput
                        key={resetKey}
                        id={id}
                        label={label}
                        endpoint={`/admin/site-pages/photos/${kind}`}
                        onBusy={onBusy}
                        onError={onError}
                        onReady={onStaged}
                        inputClassName="block text-xs text-white/70 file:mr-3 file:rounded-md file:border file:border-white/15 file:bg-white/5 file:px-3 file:py-1.5 file:text-xs file:text-white"
                    />
                    <p className="text-[11px] text-white/45">
                        A picture in any format (JPG, PNG, WebP, GIF, HEIC and
                        similar), up to 20 MB. It is converted to WebP as soon
                        as you choose it; press Save when it shows Ready.
                    </p>
                    {status === 'processing' && (
                        <p
                            role="status"
                            className="text-[11px] font-medium text-amber-300"
                        >
                            Processing…{' '}
                            {current
                                ? 'The current picture stays until the new one is ready.'
                                : 'It will appear when ready.'}
                        </p>
                    )}
                    {status === 'failed' && (
                        <p role="alert" className="text-[11px] text-red-300">
                            The picture could not be converted
                            {statusError ? `: ${statusError}` : '.'} Upload
                            another one.
                        </p>
                    )}
                    {(current || staged || status) && (
                        <button
                            type="button"
                            className={QUIET_DANGER}
                            onClick={() => {
                                setResetKey((k) => k + 1);
                                onRemove();
                            }}
                        >
                            Remove picture
                        </button>
                    )}
                </div>
            </div>
            {error && (
                <p role="alert" className="mt-1.5 text-xs text-red-300">
                    {error}
                </p>
            )}
        </div>
    );
}

let counter = 0;
const nextKey = () => `k${++counter}`;

interface MemberRow {
    _key: string;
    id: string | null;
    name: string;
    role: string;
    staged_photo: number | null;
    remove_photo: boolean;
}

function AboutForm({ state }: { state: PageState<AboutContent> }) {
    const c = state.content;
    const [errorMessages, setErrorMessages] = useState<string[]>([]);
    const { ask, dialog } = useAsk();
    const { data, setData, post, processing, errors, transform } = useForm<{
        kicker: string;
        heading: string;
        md: {
            kicker: string;
            heading: string;
            quote: string;
            paragraphs: string[];
            name: string;
            title: string;
            staged_image: number | null;
            remove_image: boolean;
        };
        team: MemberRow[];
    }>({
        kicker: c.kicker ?? '',
        heading: c.heading,
        md: {
            kicker: c.md.kicker ?? '',
            heading: c.md.heading,
            quote: c.md.quote ?? '',
            paragraphs: c.md.paragraphs,
            name: c.md.name,
            title: c.md.title ?? '',
            staged_image: null,
            remove_image: false,
        },
        team: c.team.map((m) => ({
            _key: nextKey(),
            id: m.id,
            name: m.name,
            role: m.role,
            staged_photo: null,
            remove_photo: false,
        })),
    });
    // pictures that are still uploading or converting keep the page from being saved
    const [busyPictures, setBusyPictures] = useState<Record<string, boolean>>(
        {},
    );
    const picturesBusy = Object.values(busyPictures).some(Boolean);
    const setBusy = (key: string, busy: boolean) =>
        setBusyPictures((current) => ({ ...current, [key]: busy }));

    // only what the server reads: the pictures themselves come back from the server, never from this form
    transform((form) => ({
        ...form,
        team: form.team.map((m) => ({
            id: m.id ?? '',
            name: m.name,
            role: m.role,
            staged_photo: m.staged_photo,
            remove_photo: m.remove_photo,
        })),
        _method: 'PUT',
        _version: state.version,
    }));

    // while a picture is being converted, look again every few seconds
    const converting =
        c.md.image_status === 'processing' ||
        c.team.some((m) => m.photo_status === 'processing');

    useEffect(() => {
        if (!converting) {
            return;
        }

        const timer = setInterval(
            () => router.reload({ only: ['pages'] }),
            3000,
        );

        return () => clearInterval(timer);
    }, [converting]);

    const err = (key: string) => (errors as Record<string, string>)[key];
    const setMd = (patch: Partial<typeof data.md>) =>
        setData('md', { ...data.md, ...patch });
    const setMember = (index: number, patch: Partial<MemberRow>) =>
        setData(
            'team',
            data.team.map((m, i) => (i === index ? { ...m, ...patch } : m)),
        );

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        post('/admin/site-pages/about', {
            forceFormData: true,
            preserveScroll: true,
            onError: (errs) =>
                setErrorMessages(
                    Object.values(errs).filter(Boolean) as string[],
                ),
            // the new pictures are with the server now; the page shows them as Processing
            onSuccess: () => {
                setMd({ staged_image: null, remove_image: false });
                setData(
                    'team',
                    data.team.map((m) => ({
                        ...m,
                        staged_photo: null,
                        remove_photo: false,
                    })),
                );
            },
        });
    };

    return (
        <form onSubmit={submit} className="space-y-6">
            {dialog}
            <CmsErrorDialog
                messages={errorMessages}
                onClose={() => setErrorMessages([])}
            />

            <div className={CARD}>
                <div className={CARD_ACCENT} />
                <h2 className={TITLE}>Top of the page</h2>
                <div className="space-y-5">
                    <Field
                        id="about-kicker"
                        label="Small label above the heading"
                        error={err('kicker')}
                    >
                        <input
                            id="about-kicker"
                            className={INPUT}
                            value={data.kicker}
                            onChange={(e) => setData('kicker', e.target.value)}
                        />
                    </Field>
                    <Field
                        id="about-heading"
                        label="Heading"
                        error={err('heading')}
                    >
                        <textarea
                            id="about-heading"
                            rows={3}
                            className={INPUT}
                            value={data.heading}
                            onChange={(e) => setData('heading', e.target.value)}
                        />
                    </Field>
                </div>
            </div>

            <div className={CARD}>
                <div className={CARD_ACCENT} />
                <h2 className={TITLE}>Message from the Managing Director</h2>
                <div className="space-y-5">
                    <Picture
                        id="about-md-image"
                        label="Picture"
                        current={data.md.remove_image ? null : c.md.image_url}
                        status={data.md.remove_image ? null : c.md.image_status}
                        statusError={c.md.image_error}
                        kind="md"
                        staged={data.md.staged_image}
                        onStaged={(id) =>
                            setMd({
                                staged_image: id,
                                ...(id ? { remove_image: false } : {}),
                            })
                        }
                        onBusy={(busy) => setBusy('md', busy)}
                        onError={(m) => setErrorMessages([m])}
                        onRemove={() =>
                            ask('the Managing Director’s picture', () =>
                                setMd({
                                    staged_image: null,
                                    remove_image: true,
                                }),
                            )
                        }
                        error={err('md.staged_image') ?? err('md.image_file')}
                    />
                    <p className="text-[11px] text-white/45">
                        With no picture, the portrait that came with the site is
                        shown.
                    </p>
                    <div className="grid gap-5 sm:grid-cols-2">
                        <Field
                            id="about-md-name"
                            label="Name"
                            error={err('md.name')}
                        >
                            <input
                                id="about-md-name"
                                className={INPUT}
                                value={data.md.name}
                                onChange={(e) =>
                                    setMd({ name: e.target.value })
                                }
                            />
                        </Field>
                        <Field
                            id="about-md-title"
                            label="Job title"
                            error={err('md.title')}
                        >
                            <input
                                id="about-md-title"
                                className={INPUT}
                                value={data.md.title}
                                onChange={(e) =>
                                    setMd({ title: e.target.value })
                                }
                            />
                        </Field>
                        <Field
                            id="about-md-kicker"
                            label="Small label"
                            error={err('md.kicker')}
                        >
                            <input
                                id="about-md-kicker"
                                className={INPUT}
                                value={data.md.kicker}
                                onChange={(e) =>
                                    setMd({ kicker: e.target.value })
                                }
                            />
                        </Field>
                        <Field
                            id="about-md-heading"
                            label="Heading"
                            error={err('md.heading')}
                        >
                            <input
                                id="about-md-heading"
                                className={INPUT}
                                value={data.md.heading}
                                onChange={(e) =>
                                    setMd({ heading: e.target.value })
                                }
                            />
                        </Field>
                    </div>
                    <Field
                        id="about-md-quote"
                        label="Quote"
                        error={err('md.quote')}
                    >
                        <textarea
                            id="about-md-quote"
                            rows={3}
                            className={INPUT}
                            value={data.md.quote}
                            onChange={(e) => setMd({ quote: e.target.value })}
                        />
                    </Field>
                    <div className="space-y-3">
                        <span className={LABEL}>Message paragraphs</span>
                        {data.md.paragraphs.map((paragraph, index) => (
                            <div key={index} className="flex items-start gap-2">
                                <textarea
                                    aria-label={`Paragraph ${index + 1}`}
                                    rows={3}
                                    className={INPUT}
                                    value={paragraph}
                                    onChange={(e) =>
                                        setMd({
                                            paragraphs: data.md.paragraphs.map(
                                                (p, i) =>
                                                    i === index
                                                        ? e.target.value
                                                        : p,
                                            ),
                                        })
                                    }
                                />
                                <button
                                    type="button"
                                    aria-label={`Remove paragraph ${index + 1}`}
                                    data-icon
                                    data-tone="danger"
                                    className="inline-flex h-10 w-10 shrink-0 items-center justify-center"
                                    onClick={() =>
                                        ask(`Paragraph ${index + 1}`, () =>
                                            setMd({
                                                paragraphs:
                                                    data.md.paragraphs.filter(
                                                        (_, i) => i !== index,
                                                    ),
                                            }),
                                        )
                                    }
                                >
                                    <Trash2 className="h-4 w-4" />
                                </button>
                            </div>
                        ))}
                        {err('md.paragraphs') && (
                            <p role="alert" className="text-xs text-red-300">
                                {err('md.paragraphs')}
                            </p>
                        )}
                        <button
                            type="button"
                            className={QUIET_SMALL}
                            onClick={() =>
                                setMd({
                                    paragraphs: [...data.md.paragraphs, ''],
                                })
                            }
                        >
                            <Plus className="mr-1 h-3.5 w-3.5" /> Add a
                            paragraph
                        </button>
                    </div>
                </div>
            </div>

            <div className={CARD}>
                <div className={CARD_ACCENT} />
                <h2 className={TITLE}>Our team</h2>
                <p className="mb-5 text-xs text-white/55">
                    Shown as a slider on the page. With no members, the team
                    section is hidden.
                </p>
                <div className="space-y-4">
                    {data.team.map((member, index) => {
                        // what the server holds for this person (their picture and its state)
                        const live = c.team.find(
                            (m) => m.id !== null && m.id === member.id,
                        );

                        return (
                            <div
                                key={member._key}
                                className="space-y-4 rounded-lg border border-white/10 p-4"
                            >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <span className="text-xs text-white/60">
                                        Member {index + 1}
                                    </span>
                                    <div className="flex gap-2">
                                        <button
                                            type="button"
                                            aria-label={`Move member ${index + 1} up`}
                                            disabled={index === 0}
                                            className={QUIET_SMALL}
                                            onClick={() =>
                                                setData(
                                                    'team',
                                                    move(
                                                        data.team,
                                                        index,
                                                        index - 1,
                                                    ),
                                                )
                                            }
                                        >
                                            <ArrowUp className="h-3.5 w-3.5" />
                                        </button>
                                        <button
                                            type="button"
                                            aria-label={`Move member ${index + 1} down`}
                                            disabled={
                                                index === data.team.length - 1
                                            }
                                            className={QUIET_SMALL}
                                            onClick={() =>
                                                setData(
                                                    'team',
                                                    move(
                                                        data.team,
                                                        index,
                                                        index + 1,
                                                    ),
                                                )
                                            }
                                        >
                                            <ArrowDown className="h-3.5 w-3.5" />
                                        </button>
                                        <button
                                            type="button"
                                            aria-label={`Remove member ${index + 1}`}
                                            className={QUIET_DANGER}
                                            onClick={() =>
                                                ask(
                                                    member.name ||
                                                        `Member ${index + 1}`,
                                                    () =>
                                                        setData(
                                                            'team',
                                                            data.team.filter(
                                                                (_, i) =>
                                                                    i !== index,
                                                            ),
                                                        ),
                                                )
                                            }
                                        >
                                            <Trash2 className="h-3.5 w-3.5" />
                                        </button>
                                    </div>
                                </div>
                                <div className="grid gap-4 sm:grid-cols-2">
                                    <Field
                                        id={`team-name-${member._key}`}
                                        label="Name"
                                        error={err(`team.${index}.name`)}
                                    >
                                        <input
                                            id={`team-name-${member._key}`}
                                            className={INPUT}
                                            value={member.name}
                                            onChange={(e) =>
                                                setMember(index, {
                                                    name: e.target.value,
                                                })
                                            }
                                        />
                                    </Field>
                                    <Field
                                        id={`team-role-${member._key}`}
                                        label="Role"
                                        error={err(`team.${index}.role`)}
                                    >
                                        <input
                                            id={`team-role-${member._key}`}
                                            className={INPUT}
                                            value={member.role}
                                            onChange={(e) =>
                                                setMember(index, {
                                                    role: e.target.value,
                                                })
                                            }
                                        />
                                    </Field>
                                </div>
                                <Picture
                                    id={`team-photo-${member._key}`}
                                    label="Photo"
                                    current={
                                        member.remove_photo
                                            ? null
                                            : live?.photo_url
                                    }
                                    status={
                                        member.remove_photo
                                            ? null
                                            : live?.photo_status
                                    }
                                    statusError={live?.photo_error}
                                    kind="team"
                                    staged={member.staged_photo}
                                    onStaged={(id) =>
                                        setMember(index, {
                                            staged_photo: id,
                                            ...(id
                                                ? { remove_photo: false }
                                                : {}),
                                        })
                                    }
                                    onBusy={(busy) =>
                                        setBusy(member._key, busy)
                                    }
                                    onError={(m) => setErrorMessages([m])}
                                    onRemove={() =>
                                        ask(
                                            `the photo of ${member.name || `member ${index + 1}`}`,
                                            () =>
                                                setMember(index, {
                                                    staged_photo: null,
                                                    remove_photo: true,
                                                }),
                                        )
                                    }
                                    error={
                                        err(`team.${index}.staged_photo`) ??
                                        err(`team.${index}.photo_file`)
                                    }
                                />
                            </div>
                        );
                    })}
                    <button
                        type="button"
                        className={QUIET}
                        onClick={() =>
                            setData('team', [
                                ...data.team,
                                {
                                    _key: nextKey(),
                                    id: null,
                                    name: '',
                                    role: '',
                                    staged_photo: null,
                                    remove_photo: false,
                                },
                            ])
                        }
                    >
                        <Plus className="mr-1 h-4 w-4" /> Add a team member
                    </button>
                </div>
            </div>

            <div className="flex justify-end">
                <SaveAction
                    label="Save About Us"
                    disabled={processing || picturesBusy}
                    processing={processing}
                />
            </div>
        </form>
    );
}

interface SectionRow extends Section {
    _key: string;
}

function LegalForm({
    page,
    label,
    state,
}: {
    page: 'privacy' | 'terms';
    label: string;
    state: PageState<{ sections: Section[] }>;
}) {
    const [errorMessages, setErrorMessages] = useState<string[]>([]);
    const { ask, dialog } = useAsk();
    const { data, setData, put, processing, errors, transform } = useForm<{
        sections: SectionRow[];
    }>({
        sections: state.content.sections.map((s) => ({
            title: s.title,
            body: s.body,
            _key: nextKey(),
        })),
    });

    transform((form) => ({ ...form, _version: state.version }));

    const err = (key: string) => (errors as Record<string, string>)[key];
    const setSection = (index: number, patch: Partial<SectionRow>) =>
        setData(
            'sections',
            data.sections.map((s, i) => (i === index ? { ...s, ...patch } : s)),
        );

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        put(`/admin/site-pages/${page}`, {
            preserveScroll: true,
            onError: (errs) =>
                setErrorMessages(
                    Object.values(errs).filter(Boolean) as string[],
                ),
        });
    };

    return (
        <form onSubmit={submit} className="space-y-6">
            {dialog}
            <CmsErrorDialog
                messages={errorMessages}
                onClose={() => setErrorMessages([])}
            />
            <p className="text-xs text-white/55">
                Each section has a title and paragraphs. The list of contents on
                the page is made from the section titles, in this order.
            </p>

            {data.sections.map((section, index) => (
                <div key={section._key} className={CARD}>
                    <div className={CARD_ACCENT} />
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs text-white/60">
                            Section {index + 1}
                        </span>
                        <div className="flex gap-2">
                            <button
                                type="button"
                                aria-label={`Move section ${index + 1} up`}
                                disabled={index === 0}
                                className={QUIET_SMALL}
                                onClick={() =>
                                    setData(
                                        'sections',
                                        move(data.sections, index, index - 1),
                                    )
                                }
                            >
                                <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                                type="button"
                                aria-label={`Move section ${index + 1} down`}
                                disabled={index === data.sections.length - 1}
                                className={QUIET_SMALL}
                                onClick={() =>
                                    setData(
                                        'sections',
                                        move(data.sections, index, index + 1),
                                    )
                                }
                            >
                                <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                            <button
                                type="button"
                                aria-label={`Remove section ${index + 1}`}
                                className={QUIET_DANGER}
                                onClick={() =>
                                    ask(
                                        section.title || `Section ${index + 1}`,
                                        () =>
                                            setData(
                                                'sections',
                                                data.sections.filter(
                                                    (_, i) => i !== index,
                                                ),
                                            ),
                                    )
                                }
                            >
                                <Trash2 className="h-3.5 w-3.5" />
                            </button>
                        </div>
                    </div>
                    <div className="space-y-4">
                        <Field
                            id={`${page}-title-${section._key}`}
                            label="Title"
                            error={err(`sections.${index}.title`)}
                        >
                            <input
                                id={`${page}-title-${section._key}`}
                                className={INPUT}
                                value={section.title}
                                onChange={(e) =>
                                    setSection(index, { title: e.target.value })
                                }
                            />
                        </Field>
                        <div className="space-y-3">
                            <span className={LABEL}>Paragraphs</span>
                            {section.body.map((paragraph, p) => (
                                <div key={p} className="flex items-start gap-2">
                                    <textarea
                                        aria-label={`Section ${index + 1} paragraph ${p + 1}`}
                                        rows={3}
                                        className={INPUT}
                                        value={paragraph}
                                        onChange={(e) =>
                                            setSection(index, {
                                                body: section.body.map(
                                                    (text, i) =>
                                                        i === p
                                                            ? e.target.value
                                                            : text,
                                                ),
                                            })
                                        }
                                    />
                                    <button
                                        type="button"
                                        aria-label={`Remove paragraph ${p + 1} of section ${index + 1}`}
                                        data-icon
                                        data-tone="danger"
                                        className="inline-flex h-10 w-10 shrink-0 items-center justify-center"
                                        onClick={() =>
                                            ask(
                                                `Paragraph ${p + 1} of ${section.title || `section ${index + 1}`}`,
                                                () =>
                                                    setSection(index, {
                                                        body: section.body.filter(
                                                            (_, i) => i !== p,
                                                        ),
                                                    }),
                                            )
                                        }
                                    >
                                        <Trash2 className="h-4 w-4" />
                                    </button>
                                </div>
                            ))}
                            {(err(`sections.${index}.body`) ||
                                err(`sections.${index}.body.0`)) && (
                                <p
                                    role="alert"
                                    className="text-xs text-red-300"
                                >
                                    {err(`sections.${index}.body`) ??
                                        err(`sections.${index}.body.0`)}
                                </p>
                            )}
                            <button
                                type="button"
                                className={QUIET_SMALL}
                                onClick={() =>
                                    setSection(index, {
                                        body: [...section.body, ''],
                                    })
                                }
                            >
                                <Plus className="mr-1 h-3.5 w-3.5" /> Add a
                                paragraph
                            </button>
                        </div>
                    </div>
                </div>
            ))}

            {err('sections') && (
                <p role="alert" className="text-xs text-red-300">
                    {err('sections')}
                </p>
            )}

            <button
                type="button"
                className={QUIET}
                onClick={() =>
                    setData('sections', [
                        ...data.sections,
                        { title: '', body: [''], _key: nextKey() },
                    ])
                }
            >
                <Plus className="mr-1 h-4 w-4" /> Add a section
            </button>

            <div className="flex justify-end">
                <SaveAction
                    label={`Save ${label}`}
                    disabled={processing}
                    processing={processing}
                />
            </div>
        </form>
    );
}

export default function SitePagesIndex({ pages }: Props) {
    const [tab, setTab] = useState<TabKey>('about');

    return (
        <div className="mx-auto max-w-3xl space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-white">
                    About &amp; legal pages
                </h1>
                <p className="mt-1 text-sm text-white/60">
                    The words and pictures of the About Us, Privacy Policy and
                    Terms &amp; Conditions pages on the website. Each page is
                    saved on its own.
                </p>
            </div>

            <div
                role="tablist"
                aria-label="Pages"
                className="flex flex-wrap gap-2"
            >
                {TABS.map((t) => (
                    <button
                        key={t.key}
                        type="button"
                        role="tab"
                        id={`tab-${t.key}`}
                        aria-selected={tab === t.key}
                        aria-controls={`panel-${t.key}`}
                        data-chosen={tab === t.key || undefined}
                        className={QUIET}
                        onClick={() => setTab(t.key)}
                    >
                        {t.label}
                    </button>
                ))}
            </div>

            {/* all three stay open, only one is shown, so what you typed in another tab is not lost */}
            <div
                role="tabpanel"
                id="panel-about"
                aria-labelledby="tab-about"
                hidden={tab !== 'about'}
            >
                <AboutForm key={pages.about.version} state={pages.about} />
            </div>
            <div
                role="tabpanel"
                id="panel-privacy"
                aria-labelledby="tab-privacy"
                hidden={tab !== 'privacy'}
            >
                <LegalForm
                    key={pages.privacy.version}
                    page="privacy"
                    label="Privacy Policy"
                    state={pages.privacy}
                />
            </div>
            <div
                role="tabpanel"
                id="panel-terms"
                aria-labelledby="tab-terms"
                hidden={tab !== 'terms'}
            >
                <LegalForm
                    key={pages.terms.version}
                    page="terms"
                    label="Terms & Conditions"
                    state={pages.terms}
                />
            </div>
        </div>
    );
}

SitePagesIndex.layout = (page: ReactNode) => (
    <AdminLayout title="About & legal pages">{page}</AdminLayout>
);
