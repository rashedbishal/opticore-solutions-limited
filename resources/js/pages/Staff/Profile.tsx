import type { FormEventHandler, ReactNode } from 'react';
import { Head, Link, router, useForm } from '@inertiajs/react';
import { QUIET, QUIET_SMALL } from '@/cms-glass/buttons';
import StaffLayout from '@/components/Layout/StaffLayout';
import { ask } from '@/lib/ask';

interface Props {
    extra_fields?: { id: number; label: string; value: string }[];
    profile: {
        name: string;
        code: string;
        email: string;
        department: string;
        designation: string;
        phone: string | null;
        personal_email: string | null;
        present_address: string | null;
        permanent_address: string | null;
        emergency_contact_name: string | null;
        emergency_contact_phone: string | null;
        nid_hint: string | null;
        qualifications?: string | null;
        software_skills?: string | null;
        portfolio_links?: string | null;
    };
}

const INPUT =
    'w-full rounded-xl border border-theme bg-theme-surface px-4 py-3 text-sm';

function ProtectedDetails() {
    const form = useForm({
        full_name: '',
        nid: '',
        bank_name: '',
        bank_account_number: '',
        qualifications: '',
        software_skills: '',
        portfolio_links: '',
    });
    const upload = (kind: string, file: File | undefined) =>
        file &&
        router.post(
            `/staff/profile/${kind}`,
            { file },
            { forceFormData: true, preserveScroll: true },
        );

    return (
        <>
            <form
                onSubmit={(e) => {
                    e.preventDefault();
                    form.post('/staff/profile/changes', {
                        preserveScroll: true,
                        onSuccess: () => form.reset(),
                    });
                }}
                className="neo-panel mt-8 space-y-3 rounded-2xl p-6"
            >
                <h2 className="text-lg font-bold">Ask HR to change</h2>
                {(
                    [
                        ['full_name', 'Name'],
                        ['nid', 'National ID'],
                        ['bank_name', 'Bank'],
                        ['bank_account_number', 'Account number'],
                        ['qualifications', 'Qualifications and experience'],
                        ['software_skills', 'Software proficiency'],
                        ['portfolio_links', 'Portfolio links'],
                    ] as const
                ).map(([field, label]) => (
                    <input
                        key={field}
                        aria-label={`New ${label}`}
                        placeholder={`New ${label}`}
                        value={form.data[field]}
                        onChange={(e) => form.setData(field, e.target.value)}
                        className={INPUT}
                    />
                ))}
                <button
                    type="submit"
                    disabled={form.processing}
                    className="rounded-xl border border-theme px-5 py-2 text-xs font-bold"
                >
                    Send to HR
                </button>
            </form>
            <div className="neo-panel mt-8 space-y-2 rounded-2xl p-6 text-sm">
                <h2 className="text-lg font-bold">Photo and signature</h2>
                {['photo', 'signature'].map((kind) => (
                    <label key={kind} className="block capitalize">
                        {kind} (JPG or PNG){' '}
                        <input
                            type="file"
                            accept=".jpg,.jpeg,.png"
                            onChange={(e) => upload(kind, e.target.files?.[0])}
                        />
                    </label>
                ))}
            </div>
        </>
    );
}

export default function StaffProfile({ profile, extra_fields = [] }: Props) {
    const { data, setData, put, processing, errors, wasSuccessful } = useForm({
        phone: profile.phone ?? '',
        personal_email: profile.personal_email ?? '',
        present_address: profile.present_address ?? '',
        permanent_address: profile.permanent_address ?? '',
        emergency_contact_name: profile.emergency_contact_name ?? '',
        emergency_contact_phone: profile.emergency_contact_phone ?? '',
    });
    const errorMap = errors as Record<string, string | undefined>;

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        put('/staff/profile', { preserveScroll: true });
    };

    const field = (
        id: keyof typeof data,
        label: string,
        type = 'text',
        multiline = false,
    ) => (
        <div>
            <label htmlFor={id} className="mb-1 block text-sm font-bold">
                {label}
            </label>
            {multiline ? (
                <textarea
                    id={id}
                    rows={2}
                    value={data[id]}
                    onChange={(e) => setData(id, e.target.value)}
                    className={INPUT}
                />
            ) : (
                <input
                    id={id}
                    type={type}
                    value={data[id]}
                    onChange={(e) => setData(id, e.target.value)}
                    className={INPUT}
                />
            )}
            {errorMap[id] && (
                <p className="mt-1 text-xs text-red-500">{errorMap[id]}</p>
            )}
        </div>
    );

    return (
        <>
            <Head title="My profile" />
            <h1 className="text-3xl font-black">My profile</h1>
            <p className="mt-2 text-xs text-theme-muted">
                For the mobile app or your own scripts:
                <button
                    type="button"
                    className={`${QUIET_SMALL} mt-2`}
                    onClick={async () =>
                        (await ask('Make a personal API token?', {
                            detail: 'It is shown once. Anyone with it can read your tasks, leave and payslips, and can ask for leave or record your attendance as you.',
                            yes: 'Make token',
                        })) && router.post('/staff/api-token')
                    }
                >
                    Make a personal API token
                </button>
            </p>

            {/* the wide column: my details on the left, my contact details on the right */}
            <div className="portal-split">
                <div>
                    <dl className="neo-panel mt-6 grid gap-3 rounded-2xl p-6 text-sm sm:grid-cols-2">
                        {[
                            ['Name', profile.name],
                            ['Employee ID', profile.code],
                            ['Sign-in email', profile.email],
                            ['Job title', profile.designation],
                            ['Department', profile.department],
                            ['National ID', profile.nid_hint ?? 'Not on file'],
                            [
                                'Qualifications and experience',
                                profile.qualifications || 'Not on file',
                            ],
                            [
                                'Software proficiency',
                                profile.software_skills || 'Not on file',
                            ],
                            [
                                'Portfolio links',
                                profile.portfolio_links || 'Not on file',
                            ],
                        ].map(([label, value]) => (
                            <div key={label}>
                                <dt className="text-xs font-bold text-theme-muted">
                                    {label}
                                </dt>
                                <dd>{value}</dd>
                            </div>
                        ))}
                    </dl>
                    <p className="mt-2 text-xs text-theme-muted">
                        To change these, ask HR.
                    </p>
                </div>
                <form
                    onSubmit={submit}
                    className="neo-panel mt-8 space-y-4 rounded-2xl p-6"
                >
                    <h2 className="text-lg font-bold">Your contact details</h2>
                    {field('phone', 'Phone')}
                    {field('personal_email', 'Personal email', 'email')}
                    {field('present_address', 'Present address', 'text', true)}
                    {field(
                        'permanent_address',
                        'Permanent address',
                        'text',
                        true,
                    )}
                    {field('emergency_contact_name', 'Emergency contact name')}
                    {field(
                        'emergency_contact_phone',
                        'Emergency contact phone',
                    )}
                    <button
                        type="submit"
                        disabled={processing}
                        className="rounded-xl bg-foreground px-6 py-3 text-xs font-black tracking-widest text-background uppercase disabled:opacity-50"
                    >
                        Save
                    </button>
                    {wasSuccessful && (
                        <p role="status" className="text-sm text-emerald-500">
                            Saved.
                        </p>
                    )}
                </form>
            </div>
            {extra_fields.length > 0 && (
                <dl className="neo-panel mt-6 space-y-1 rounded-2xl p-6 text-sm">
                    {extra_fields.map((f) => (
                        <div key={f.id} className="flex gap-3">
                            <dt className="w-48 text-theme-muted">{f.label}</dt>
                            <dd>{f.value}</dd>
                        </div>
                    ))}
                </dl>
            )}
            <ProtectedDetails />
            <Link href="/two-factor/setup" className={`${QUIET} mt-8`}>
                Two-step sign-in →
            </Link>
        </>
    );
}

StaffProfile.layout = (page: ReactNode) => <StaffLayout>{page}</StaffLayout>;
