import type { CareerFormData, JobListing } from '@/types';
import type { ReactNode } from 'react';
import { Head, useForm } from '@inertiajs/react';
import {
    ArrowUpRight,
    CheckCircle2,
    Globe,
    Lightbulb,
    TrendingUp,
    X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { culturePerks } from '@/lib/site';
import { Hero, SitePage } from '@/start-services/site/SitePage';

const MAX_RESUME_SIZE = 5 * 1024 * 1024;

const initialValues: CareerFormData = {
    name: '',
    email: '',
    phone: '',
    role: '',
    portfolio_url: '',
    resume: null,
};

const personalFields = [
    { key: 'name' as const, label: 'Name', type: 'text', required: true },
    { key: 'phone' as const, label: 'Phone', type: 'text', required: true },
    { key: 'email' as const, label: 'Email', type: 'email', required: true },
    {
        key: 'portfolio_url' as const,
        label: 'Portfolio URL',
        type: 'url',
        required: false,
    },
];

/** In the order of `culturePerks`. */
const PERK_ICONS = [Globe, Lightbulb, TrendingUp];

function formatFileSize(bytes: number): string {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

interface Props {
    jobListings: JobListing[];
}

export default function Career({ jobListings }: Props) {
    const [open, setOpen] = useState(false);
    const [submitted, setSubmitted] = useState(false);
    const form = useForm<CareerFormData>(initialValues);
    const resumeInputRef = useRef<HTMLInputElement>(null);
    const dialog = useRef<HTMLDialogElement>(null);

    // showModal gives the focus trap, Escape and the return of focus to the button that opened it
    useEffect(() => {
        const box = dialog.current;

        if (!open || !box || box.open) {
            return;
        }

        if (box.showModal) {
            box.showModal();
        } else {
            box.setAttribute('open', '');
        }
    }, [open]);

    const openRole = (role: string) => {
        form.setData('role', role);
        setSubmitted(false);
        setOpen(true);
    };

    const close = () => {
        if (dialog.current?.close) {
            dialog.current.close();
        } else {
            setOpen(false);
        }
    };

    const removeResume = () => {
        form.clearErrors('resume');
        form.setData('resume', null);

        if (resumeInputRef.current) {
            resumeInputRef.current.value = '';
        }
    };

    const selectResume = (input: HTMLInputElement) => {
        const file = input.files?.[0] ?? null;
        const refusal =
            file && file.type !== 'application/pdf'
                ? 'The resume must be a PDF file.'
                : file && file.size > MAX_RESUME_SIZE
                  ? 'The resume must not be larger than 5MB.'
                  : null;

        if (refusal) {
            form.setError('resume', refusal);
            form.setData('resume', null);
            input.value = '';

            return;
        }

        form.clearErrors('resume');
        form.setData('resume', file);
    };

    const submit = () => {
        form.post('/api/career/apply', {
            preserveScroll: true,
            forceFormData: true,
            onSuccess: () => {
                setSubmitted(true);
                form.reset('name', 'email', 'phone', 'portfolio_url', 'resume');

                if (resumeInputRef.current) {
                    resumeInputRef.current.value = '';
                }
            },
        });
    };

    return (
        <>
            <Head>
                <title>Career</title>
                <meta
                    name="description"
                    content="Join Opticore Solutions Limited and work on premium creative, digital marketing, 3D production, and web projects from anywhere."
                />
                <meta
                    property="og:title"
                    content="Career — Opticore Solutions Limited"
                />
            </Head>

            <SitePage>
                <Hero kicker="Career" title="Join Our Team">
                    We are building a lean, high-standard team that cares about
                    craft, momentum, and digital work that actually feels
                    premium.
                </Hero>

                <section>
                    <h2 className="osp-head">Why People Like Working Here</h2>
                    <div className="osp-tiles">
                        {culturePerks.map((perk, index) => {
                            const Icon = PERK_ICONS[index % PERK_ICONS.length];

                            return (
                                <article className="osp-tile" key={perk.title}>
                                    <Icon aria-hidden="true" />
                                    <h3>{perk.title}</h3>
                                    <p>{perk.description}</p>
                                </article>
                            );
                        })}
                    </div>
                </section>

                <section>
                    <h2 className="osp-head">Remote Opportunities</h2>
                    {jobListings.length === 0 ? (
                        <p className="osp-tile osp-empty">
                            There are no open roles right now. Please check back
                            later.
                        </p>
                    ) : (
                        <div className="osp-tiles">
                            {jobListings.map((job) => (
                                <article
                                    className="osp-tile osp-job"
                                    key={job.title}
                                >
                                    <p className="osp-meta">
                                        {job.location} · {job.type}
                                    </p>
                                    <h3>{job.title}</h3>
                                    <p>{job.description}</p>
                                    <button
                                        type="button"
                                        className="osp-button"
                                        aria-label={`Apply for ${job.title}`}
                                        onClick={() => openRole(job.title)}
                                    >
                                        Apply Now
                                        <ArrowUpRight aria-hidden="true" />
                                    </button>
                                </article>
                            ))}
                        </div>
                    )}
                </section>

                {open && (
                    <dialog
                        data-lenis-prevent
                        ref={dialog}
                        className="osp-apply"
                        aria-labelledby="career-apply-title"
                        onClose={() => setOpen(false)}
                    >
                        <header>
                            <h2 id="career-apply-title">
                                {submitted ? 'Applied for' : 'Apply for'}{' '}
                                {form.data.role}
                            </h2>
                            <button
                                type="button"
                                aria-label="Close"
                                onClick={close}
                            >
                                <X aria-hidden="true" />
                            </button>
                        </header>

                        {submitted ? (
                            <div className="osp-sent" role="status">
                                <CheckCircle2 aria-hidden="true" />
                                <h3>Application received</h3>
                                <p>
                                    Thanks for applying. Our team will review
                                    your submission and follow up if there is a
                                    strong fit.
                                </p>
                                <button
                                    type="button"
                                    className="osp-button"
                                    onClick={close}
                                >
                                    Done
                                </button>
                            </div>
                        ) : (
                            <form
                                className="osp-form"
                                onSubmit={(event) => {
                                    event.preventDefault();
                                    submit();
                                }}
                            >
                                {personalFields.map((field) => (
                                    <Field
                                        key={field.key}
                                        id={`career-${field.key}`}
                                        label={field.label}
                                        optional={!field.required}
                                        error={form.errors[field.key]}
                                    >
                                        <input
                                            id={`career-${field.key}`}
                                            type={field.type}
                                            value={form.data[field.key]}
                                            aria-required={field.required}
                                            aria-invalid={
                                                !!form.errors[field.key]
                                            }
                                            onChange={(event) =>
                                                form.setData(
                                                    field.key,
                                                    event.target.value,
                                                )
                                            }
                                        />
                                    </Field>
                                ))}

                                <div className="osp-wide">
                                    <Field
                                        id="resume-upload"
                                        label="Resume / CV (PDF only, up to 5MB)"
                                        error={form.errors.resume}
                                    >
                                        <input
                                            id="resume-upload"
                                            ref={resumeInputRef}
                                            type="file"
                                            accept="application/pdf,.pdf"
                                            onChange={(event) =>
                                                selectResume(event.target)
                                            }
                                        />
                                    </Field>
                                    {form.data.resume && (
                                        <p className="osp-file">
                                            <span>
                                                <b>{form.data.resume.name}</b>
                                                {' · '}
                                                {formatFileSize(
                                                    form.data.resume.size,
                                                )}
                                            </span>
                                            <button
                                                type="button"
                                                aria-label="Remove selected resume"
                                                onClick={removeResume}
                                            >
                                                <X aria-hidden="true" />
                                            </button>
                                        </p>
                                    )}
                                </div>

                                <button
                                    type="submit"
                                    className="osp-button osp-wide"
                                    aria-label="Submit career application"
                                    disabled={form.processing}
                                >
                                    {form.processing
                                        ? 'Submitting...'
                                        : 'Submit Application'}
                                </button>
                            </form>
                        )}
                    </dialog>
                )}
            </SitePage>
        </>
    );
}

function Field({
    id,
    label,
    optional = false,
    error,
    children,
}: {
    id: string;
    label: string;
    optional?: boolean;
    error?: string;
    children: ReactNode;
}) {
    return (
        <div className="osp-field">
            <label htmlFor={id}>
                {label}
                {optional && ' (optional)'}
            </label>
            {children}
            {error && (
                <p className="osp-error" role="alert">
                    {error}
                </p>
            )}
        </div>
    );
}

Career.layout = (page: ReactNode) => page;
