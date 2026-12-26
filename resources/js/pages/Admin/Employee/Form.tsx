import type { FormEventHandler, ReactNode } from 'react';
import { Link, useForm, router } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import GlassSelect from '@/cms-glass/GlassSelect';
import HistoryLink from '@/components/Admin/HistoryLink';
import AdminLayout from '@/components/Layout/AdminLayout';
import adminRoutes from '@/routes/admin';

const INPUT =
    'block w-full rounded-lg border border-white/8 bg-white/4 px-3 py-2 text-sm text-white placeholder-white/20 outline-none focus:border-violet-500/50 disabled:opacity-60';
const LABEL =
    'mb-1 block font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/70 uppercase';
const CARD = 'rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-6';

interface Named {
    id: number;
    name: string;
}

interface Props {
    employee: {
        id: number;
        email: string;
        employee_code: string;
        full_name: string;
        personal_email: string | null;
        phone: string | null;
        present_address: string | null;
        permanent_address: string | null;
        date_of_birth: string | null;
        nid_hint: string | null;
        blood_group: string | null;
        qualifications?: string | null;
        software_skills?: string | null;
        portfolio_links?: string | null;
        emergency_contact_name: string | null;
        emergency_contact_phone: string | null;
        department_id: number;
        designation_id: number;
        employment_type_id: number;
        reports_to_employee_id: number | null;
        secondary_manager_ids: number[];
        joined_on: string;
        probation_ends_on: string | null;
        contract_ends_on?: string | null;
        timeline?: { id: number; on: string; detail: string }[];
        extra_fields?: { id: number; label: string; value: string }[];
        other_department_ids?: number[];
        weekly_off_days?: number[] | null;
        joining_template_id?: number | null;
        status: string;
        is_team_leader: boolean;
    } | null;
    hidden_fields?: string[];
    departments: Named[];
    designations: Named[];
    employmentTypes: Named[];
    bloodGroups: string[];
    colleagues: { id: number; name: string; code: string }[];
    roleOptions?: string[] | null;
}

function OtherDepartments({
    employeeId,
    mainId,
    chosen,
    departments,
}: {
    employeeId: number;
    mainId: number;
    chosen: number[];
    departments: Named[];
}) {
    return (
        <fieldset className="mx-auto mt-6 flex max-w-4xl flex-wrap gap-4 rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-6 text-sm text-zinc-300">
            <legend className="font-bold text-white">
                Also works in these departments
            </legend>
            {departments
                .filter((d) => d.id !== mainId)
                .map((d) => (
                    <label key={d.id} className="flex items-center gap-2">
                        <input
                            type="checkbox"
                            checked={chosen.includes(Number(d.id))}
                            onChange={(e) =>
                                router.put(
                                    `/admin/employees/${employeeId}/departments`,
                                    {
                                        department_ids: e.target.checked
                                            ? [...chosen, Number(d.id)]
                                            : chosen.filter(
                                                  (id) => id !== Number(d.id),
                                              ),
                                    },
                                    { preserveScroll: true },
                                )
                            }
                        />
                        {d.name}
                    </label>
                ))}
        </fieldset>
    );
}

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function OffDays({
    employeeId,
    days,
}: {
    employeeId: number;
    days: number[] | null;
}) {
    const save = (own: boolean, next: number[]) =>
        router.put(
            `/admin/employees/${employeeId}/off-days`,
            { own, days: next },
            { preserveScroll: true },
        );

    return (
        <fieldset className="mx-auto mt-6 flex max-w-4xl flex-wrap items-center gap-4 rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-6 text-sm text-zinc-300">
            <legend className="font-bold text-white">Weekly off days</legend>
            <label className="flex items-center gap-2">
                <input
                    type="checkbox"
                    checked={days === null}
                    onChange={(e) => save(!e.target.checked, days ?? [])}
                />
                Same as the company
            </label>
            {days !== null &&
                DAYS.map((name, index) => (
                    <label key={name} className="flex items-center gap-1">
                        <input
                            type="checkbox"
                            checked={days.includes(index)}
                            onChange={(e) =>
                                save(
                                    true,
                                    e.target.checked
                                        ? [...days, index]
                                        : days.filter((d) => d !== index),
                                )
                            }
                        />
                        {name}
                    </label>
                ))}
        </fieldset>
    );
}

function ExtraFields({
    employeeId,
    fields,
}: {
    employeeId: number;
    fields: { id: number; label: string; value: string }[];
}) {
    const [values, setValues] = useState<Record<number, string>>(
        Object.fromEntries(fields.map((f) => [f.id, f.value])),
    );
    const [label, setLabel] = useState('');
    const input =
        'rounded-lg border border-white/8 bg-white/4 px-3 py-1.5 text-sm text-white';
    const button = 'rounded-lg border border-white/10 px-3 py-1.5 text-sm';

    return (
        <div className="mx-auto mt-6 max-w-4xl space-y-2 rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-6 text-sm text-zinc-300">
            <h2 className="text-lg font-bold text-white">Extra details</h2>
            {fields.map((f) => (
                <label key={f.id} className="flex items-center gap-3">
                    <span className="w-48">{f.label}</span>
                    <input
                        value={values[f.id] ?? ''}
                        onChange={(e) =>
                            setValues({ ...values, [f.id]: e.target.value })
                        }
                        className={`${input} flex-1`}
                    />
                </label>
            ))}
            {fields.length > 0 && (
                <button
                    type="button"
                    className={button}
                    onClick={() =>
                        router.put(
                            adminRoutes.employees.extraFields.update.url(
                                employeeId,
                            ),
                            { values },
                            { preserveScroll: true },
                        )
                    }
                >
                    Save details
                </button>
            )}
            <div className="flex gap-2 pt-2">
                <input
                    aria-label="New field name"
                    placeholder="Add a field for all employees"
                    value={label}
                    onChange={(e) => setLabel(e.target.value)}
                    className={input}
                />
                <button
                    type="button"
                    className={button}
                    disabled={!label}
                    onClick={() =>
                        router.post(
                            adminRoutes.employees.extraFields.store.url(),
                            { label },
                            {
                                preserveScroll: true,
                                onSuccess: () => setLabel(''),
                            },
                        )
                    }
                >
                    Add field
                </button>
            </div>
        </div>
    );
}

export default function EmployeeForm({
    employee,
    departments,
    designations,
    employmentTypes,
    bloodGroups,
    colleagues,
    roleOptions = null,
    hidden_fields = [],
}: Props) {
    const editing = employee !== null;
    const { data, setData, post, put, processing, errors } = useForm({
        email: '',
        password: '',
        roles: [] as string[],
        employee_code: employee?.employee_code ?? '',
        full_name: employee?.full_name ?? '',
        personal_email: employee?.personal_email ?? '',
        phone: employee?.phone ?? '',
        present_address: employee?.present_address ?? '',
        permanent_address: employee?.permanent_address ?? '',
        date_of_birth: employee?.date_of_birth ?? '',
        nid: '',
        blood_group: employee?.blood_group ?? '',
        qualifications: employee?.qualifications ?? '',
        software_skills: employee?.software_skills ?? '',
        portfolio_links: employee?.portfolio_links ?? '',
        emergency_contact_name: employee?.emergency_contact_name ?? '',
        emergency_contact_phone: employee?.emergency_contact_phone ?? '',
        department_id: employee?.department_id ?? departments[0]?.id ?? 0,
        designation_id: employee?.designation_id ?? designations[0]?.id ?? 0,
        employment_type_id:
            employee?.employment_type_id ?? employmentTypes[0]?.id ?? 0,
        reports_to_employee_id: employee?.reports_to_employee_id ?? '',
        secondary_manager_ids: employee?.secondary_manager_ids ?? [],
        joined_on: employee?.joined_on ?? '',
        probation_ends_on: employee?.probation_ends_on ?? '',
        contract_ends_on: employee?.contract_ends_on ?? '',
    });
    const errorMap = errors as Record<string, string | undefined>;
    const messages = Object.values(errorMap).filter(Boolean) as string[];
    const errorBox = useRef<HTMLDivElement>(null);
    const errorText = messages.join('|');

    // The error box sits at the top of a long form: bring it into view when errors arrive.
    useEffect(() => {
        if (errorText !== '') {
            errorBox.current?.scrollIntoView({
                behavior: 'smooth',
                block: 'center',
            });
        }
    }, [errorText]);

    const fieldError = (id: string) =>
        errorMap[id] ? (
            <p className="mt-1 text-xs text-red-400">{errorMap[id]}</p>
        ) : null;

    const submit: FormEventHandler = (e) => {
        e.preventDefault();

        if (employee) {
            put(adminRoutes.employees.update.url(employee.id), {
                preserveScroll: true,
            });
        } else {
            post(adminRoutes.employees.store.url());
        }
    };

    const text = (
        id: keyof typeof data,
        label: string,
        type = 'text',
        extra: Record<string, unknown> = {},
    ) => (
        <div>
            <label htmlFor={id} className={LABEL}>
                {label}
            </label>
            <input
                id={id}
                type={type}
                value={String(data[id] ?? '')}
                onChange={(e) => setData(id, e.target.value as never)}
                className={`${INPUT} ${errorMap[id] ? 'border-red-500/60' : ''}`}
                {...extra}
            />
            {fieldError(id)}
        </div>
    );

    const select = (
        id: keyof typeof data,
        label: string,
        options: Named[],
        blank?: string,
    ) => (
        <div>
            <label htmlFor={id} className={LABEL}>
                {label}
            </label>
            <GlassSelect
                id={id}
                value={String(data[id] ?? '')}
                onChange={(e) =>
                    setData(
                        id,
                        (blank !== undefined && e.target.value === ''
                            ? ''
                            : Number(e.target.value)) as never,
                    )
                }
                className={`${INPUT} ${errorMap[id] ? 'border-red-500/60' : ''}`}
            >
                {blank !== undefined && <option value="">{blank}</option>}
                {options.map((option) => (
                    <option key={option.id} value={option.id}>
                        {option.name}
                    </option>
                ))}
            </GlassSelect>
            {fieldError(id)}
        </div>
    );

    return (
        <>
            <form onSubmit={submit} className="mx-auto max-w-4xl space-y-6">
                {hidden_fields.length > 0 && (
                    <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-300">
                        A Super Admin has kept some personal details back from
                        you. They show empty here and are left as they are when
                        you save.
                    </p>
                )}
                <div>
                    <h1 className="text-2xl font-bold text-white">
                        {editing ? employee.full_name : 'Add employee'}
                    </h1>
                    {editing && (
                        <HistoryLink type="employee" id={employee.id} />
                    )}
                    {editing && employee.is_team_leader && (
                        <p className="text-sm text-violet-300">Team Leader</p>
                    )}
                </div>

                {messages.length > 0 && (
                    <div
                        ref={errorBox}
                        role="alert"
                        className="rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300"
                    >
                        <p className="mb-1 font-semibold">
                            Please fix these before saving:
                        </p>
                        {messages.map((message) => (
                            <p key={message}>{message}</p>
                        ))}
                    </div>
                )}

                <div className={`${CARD} grid gap-4 sm:grid-cols-2`}>
                    <h2 className="text-lg font-bold text-white sm:col-span-2">
                        Sign-in account
                    </h2>
                    {editing ? (
                        <div className="sm:col-span-2">
                            <p className={LABEL}>Company email (sign-in)</p>
                            <p className="text-sm text-zinc-200">
                                {employee.email}
                            </p>
                        </div>
                    ) : (
                        <>
                            {text('email', 'Company email (sign-in)', 'email', {
                                required: true,
                            })}
                            {text('password', 'First password', 'password', {
                                required: true,
                                autoComplete: 'new-password',
                            })}
                            {roleOptions !== null && (
                                <fieldset className="sm:col-span-2">
                                    <legend className={LABEL}>Roles</legend>
                                    {roleOptions.length === 0 ? (
                                        <p className="text-sm text-zinc-400">
                                            No roles yet. Make them under
                                            Governance, Roles, then come back.
                                        </p>
                                    ) : (
                                        <div className="flex flex-wrap gap-4">
                                            {roleOptions.map((role) => (
                                                <label
                                                    key={role}
                                                    className="flex items-center gap-2 text-sm text-zinc-200"
                                                >
                                                    <input
                                                        type="checkbox"
                                                        checked={data.roles.includes(
                                                            role,
                                                        )}
                                                        onChange={(e) =>
                                                            setData(
                                                                'roles',
                                                                e.target.checked
                                                                    ? [
                                                                          ...data.roles,
                                                                          role,
                                                                      ]
                                                                    : data.roles.filter(
                                                                          (r) =>
                                                                              r !==
                                                                              role,
                                                                      ),
                                                            )
                                                        }
                                                    />
                                                    {role}
                                                </label>
                                            ))}
                                        </div>
                                    )}
                                    <p className="mt-1 text-xs text-zinc-500">
                                        Only the mother admin sees this. The
                                        password is asked again when a role is
                                        chosen.
                                    </p>
                                </fieldset>
                            )}
                        </>
                    )}
                </div>

                <div className={`${CARD} grid gap-4 sm:grid-cols-2`}>
                    <h2 className="text-lg font-bold text-white sm:col-span-2">
                        Job
                    </h2>
                    {text('employee_code', 'Employee ID', 'text', {
                        required: true,
                    })}
                    {text('full_name', 'Full name', 'text', { required: true })}
                    {select('department_id', 'Department', departments)}
                    {select('designation_id', 'Job title', designations)}
                    {select(
                        'employment_type_id',
                        'Employment type',
                        employmentTypes,
                    )}
                    {text('joined_on', 'Joined on', 'date', { required: true })}
                    {text('probation_ends_on', 'Probation ends on', 'date')}
                    {text('contract_ends_on', 'Contract ends on', 'date')}
                    <div>
                        <label
                            htmlFor="reports_to_employee_id"
                            className={LABEL}
                        >
                            Reports to (approves leave)
                        </label>
                        <GlassSelect
                            id="reports_to_employee_id"
                            value={String(data.reports_to_employee_id)}
                            onChange={(e) =>
                                setData(
                                    'reports_to_employee_id',
                                    e.target.value === ''
                                        ? ''
                                        : (Number(e.target.value) as never),
                                )
                            }
                            className={INPUT}
                        >
                            <option value="">Nobody</option>
                            {colleagues.map((c) => (
                                <option key={c.id} value={c.id}>
                                    {c.name} ({c.code})
                                </option>
                            ))}
                        </GlassSelect>
                    </div>
                    <fieldset className="sm:col-span-2">
                        <legend className={LABEL}>
                            Also reports to (optional)
                        </legend>
                        <div className="flex flex-wrap gap-x-5 gap-y-2">
                            {colleagues.map((c) => (
                                <label
                                    key={c.id}
                                    className="flex items-center gap-2 text-sm text-zinc-300"
                                >
                                    <input
                                        type="checkbox"
                                        checked={data.secondary_manager_ids.includes(
                                            c.id,
                                        )}
                                        onChange={(e) =>
                                            setData(
                                                'secondary_manager_ids',
                                                e.target.checked
                                                    ? [
                                                          ...data.secondary_manager_ids,
                                                          c.id,
                                                      ]
                                                    : data.secondary_manager_ids.filter(
                                                          (id) => id !== c.id,
                                                      ),
                                            )
                                        }
                                        className="h-4 w-4 accent-violet-500"
                                    />
                                    {c.name}
                                </label>
                            ))}
                        </div>
                    </fieldset>
                </div>

                <div className={`${CARD} grid gap-4 sm:grid-cols-2`}>
                    <h2 className="text-lg font-bold text-white sm:col-span-2">
                        Personal details
                    </h2>
                    {text('personal_email', 'Personal email', 'email')}
                    {text('qualifications', 'Qualifications and experience')}
                    {text('software_skills', 'Software proficiency')}
                    {text('portfolio_links', 'Portfolio links')}
                    {text('phone', 'Phone')}
                    {text('date_of_birth', 'Date of birth', 'date')}
                    <div>
                        <label htmlFor="blood_group" className={LABEL}>
                            Blood group
                        </label>
                        <GlassSelect
                            id="blood_group"
                            value={data.blood_group}
                            onChange={(e) =>
                                setData('blood_group', e.target.value)
                            }
                            className={INPUT}
                        >
                            <option value="">Not given</option>
                            {bloodGroups.map((group) => (
                                <option key={group}>{group}</option>
                            ))}
                        </GlassSelect>
                    </div>
                    {text(
                        'nid',
                        editing && employee.nid_hint
                            ? `National ID (saved: ${employee.nid_hint}; leave empty to keep)`
                            : 'National ID (optional)',
                        'text',
                        { autoComplete: 'off' },
                    )}
                    <div className="grid gap-4 sm:col-span-2 sm:grid-cols-2">
                        <div>
                            <label htmlFor="present_address" className={LABEL}>
                                Present address
                            </label>
                            <textarea
                                id="present_address"
                                rows={2}
                                value={data.present_address}
                                onChange={(e) =>
                                    setData('present_address', e.target.value)
                                }
                                className={INPUT}
                            />
                        </div>
                        <div>
                            <label
                                htmlFor="permanent_address"
                                className={LABEL}
                            >
                                Permanent address
                            </label>
                            <textarea
                                id="permanent_address"
                                rows={2}
                                value={data.permanent_address}
                                onChange={(e) =>
                                    setData('permanent_address', e.target.value)
                                }
                                className={INPUT}
                            />
                        </div>
                    </div>
                    {text('emergency_contact_name', 'Emergency contact name')}
                    {text('emergency_contact_phone', 'Emergency contact phone')}
                </div>

                <div className="flex gap-3">
                    <button
                        type="submit"
                        disabled={processing}
                        className="rounded-lg border border-violet-400/30 bg-violet-600 px-5 py-2 text-sm font-semibold text-white disabled:opacity-50"
                    >
                        {editing ? 'Save employee' : 'Add employee'}
                    </button>
                    <Link
                        href={adminRoutes.employees.index.url()}
                        className="rounded-lg border border-white/10 px-5 py-2 text-sm text-zinc-200"
                    >
                        Back
                    </Link>
                    {employee && (
                        <Link
                            href={adminRoutes.employees.offboarding.show.url(
                                employee.id,
                            )}
                            className="ml-auto rounded-lg border border-red-400/30 px-5 py-2 text-sm text-red-300"
                        >
                            {employee.status === 'active'
                                ? 'Leaving the company'
                                : 'Leaving details'}
                        </Link>
                    )}
                    {employee && (
                        <Link
                            href={adminRoutes.employees.viewAs.url(employee.id)}
                            method="post"
                            as="button"
                            type="button"
                            className="rounded-lg border border-amber-400/30 px-5 py-2 text-sm text-amber-300"
                        >
                            View as
                        </Link>
                    )}
                </div>
            </form>

            {employee && (
                <OtherDepartments
                    employeeId={employee.id}
                    mainId={Number(data.department_id)}
                    chosen={employee.other_department_ids ?? []}
                    departments={departments}
                />
            )}

            {employee?.joining_template_id && (
                <p className="mx-auto mt-6 max-w-4xl text-sm">
                    <button
                        type="button"
                        className="font-bold text-cyan-300"
                        onClick={() =>
                            router.post(
                                `/admin/employees/paperwork/templates/${employee.joining_template_id}/generate`,
                                { employee_id: employee.id },
                                { preserveScroll: true },
                            )
                        }
                    >
                        Make this person's joining letter
                    </button>
                </p>
            )}

            {employee && (
                <OffDays
                    employeeId={employee.id}
                    days={employee.weekly_off_days ?? null}
                />
            )}

            {employee && (
                <ExtraFields
                    key={employee.extra_fields?.length ?? 0}
                    employeeId={employee.id}
                    fields={employee.extra_fields ?? []}
                />
            )}

            {employee?.timeline && employee.timeline.length > 0 && (
                <div className="mx-auto mt-6 max-w-4xl rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-6 text-sm text-zinc-300">
                    <h2 className="mb-2 text-lg font-bold text-white">
                        Job history
                    </h2>
                    <ul className="space-y-1">
                        {employee.timeline.map((e) => (
                            <li key={e.id}>
                                <span className="mr-3 font-mono text-zinc-500">
                                    {e.on}
                                </span>
                                {e.detail}
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </>
    );
}

EmployeeForm.layout = (page: ReactNode) => (
    <AdminLayout title="Employee">{page}</AdminLayout>
);
