import type { FormEventHandler, ReactNode } from 'react';
import { Head, useForm } from '@inertiajs/react';
import StaffLayout from '@/components/Layout/StaffLayout';

interface Props {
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
    };
}

const INPUT =
    'w-full rounded-xl border border-theme bg-theme-surface px-4 py-3 text-sm';

export default function StaffProfile({ profile }: Props) {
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

            <dl className="neo-panel mt-6 grid gap-3 rounded-2xl p-6 text-sm sm:grid-cols-2">
                {[
                    ['Name', profile.name],
                    ['Employee ID', profile.code],
                    ['Sign-in email', profile.email],
                    ['Job title', profile.designation],
                    ['Department', profile.department],
                    ['National ID', profile.nid_hint ?? 'Not on file'],
                ].map(([label, value]) => (
                    <div key={label}>
                        <dt className="text-xs font-bold text-theme-muted">
                            {label}
                        </dt>
                        <dd>{value}</dd>
                    </div>
                ))}
                <p className="text-xs text-theme-muted sm:col-span-2">
                    To change these, ask HR.
                </p>
            </dl>

            <form onSubmit={submit} className="mt-8 space-y-4">
                <h2 className="text-lg font-bold">Your contact details</h2>
                {field('phone', 'Phone')}
                {field('personal_email', 'Personal email', 'email')}
                {field('present_address', 'Present address', 'text', true)}
                {field('permanent_address', 'Permanent address', 'text', true)}
                {field('emergency_contact_name', 'Emergency contact name')}
                {field('emergency_contact_phone', 'Emergency contact phone')}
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
        </>
    );
}

StaffProfile.layout = (page: ReactNode) => <StaffLayout>{page}</StaffLayout>;
