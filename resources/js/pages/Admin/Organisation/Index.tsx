import type { ReactNode } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import { useState } from 'react';
import { QUIET } from '@/cms-glass/buttons';
import GlassSelect from '@/cms-glass/GlassSelect';
import BlockedButton from '@/components/Admin/BlockedButton';
import { SaveAction } from '@/components/Admin/RowActions';
import AdminLayout from '@/components/Layout/AdminLayout';
import { askDelete } from '@/lib/ask';
import adminRoutes from '@/routes/admin';

const INPUT =
    'block w-full rounded-lg border border-white/8 bg-white/4 px-3 py-2 text-sm text-white placeholder-white/20 outline-none focus:border-violet-500/50';
const CARD = 'rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-6';
const BUTTON =
    'rounded-lg border border-violet-400/30 bg-violet-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50';
const GHOST =
    'rounded-lg border border-white/10 px-3 py-2 text-sm text-zinc-200 hover:text-white';

interface Department {
    id: number;
    name: string;
    is_active: boolean;
    employees: number;
    team_leader_id: number | null;
    team_leader: string | null;
    candidates: { id: number; name: string }[];
}

interface Counted {
    id: number;
    name: string;
    employees_count: number;
    notice_period_days?: number;
    festival_bonus_percent?: number;
    festival_bonus_after_months?: number;
    joining_template_id?: number | null;
    records_extra_hours?: boolean;
}

interface Step {
    id: number;
    title: string;
    is_active: boolean;
}

const people = (n: number) => `${n} employee${n === 1 ? '' : 's'}`;

const act = (method: 'post' | 'put' | 'delete', url: string, data = {}) =>
    router[method](url, data, { preserveScroll: true });

function NameRow({
    item,
    saveUrl,
    deleteUrl,
    label,
}: {
    item: Counted;
    saveUrl: string;
    deleteUrl: string;
    label: string;
}) {
    const [name, setName] = useState(item.name);
    const [notice, setNotice] = useState(String(item.notice_period_days ?? ''));
    const [bonus, setBonus] = useState(
        String(item.festival_bonus_percent ?? ''),
    );
    const [letter, setLetter] = useState(
        String(item.joining_template_id ?? ''),
    );
    const [recordsHours, setRecordsHours] = useState(
        item.records_extra_hours ?? true,
    );
    const letterTemplates =
        (usePage().props.letterTemplates as { id: number; name: string }[]) ??
        [];
    const [bonusMonths, setBonusMonths] = useState(
        String(item.festival_bonus_after_months ?? ''),
    );

    return (
        <li className="flex flex-wrap items-center gap-2">
            <input
                aria-label={`${label} name`}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={`${INPUT} max-w-xs`}
            />
            {item.notice_period_days !== undefined && (
                <label className="flex items-center gap-2 text-sm text-zinc-400">
                    Notice days
                    <input
                        type="number"
                        min={0}
                        max={365}
                        value={notice}
                        onChange={(e) => setNotice(e.target.value)}
                        className={`${INPUT} !w-20`}
                    />
                </label>
            )}
            {item.festival_bonus_percent !== undefined && (
                <>
                    <label className="flex items-center gap-2 text-sm text-zinc-400">
                        Festival bonus %
                        <input
                            type="number"
                            min={0}
                            max={100}
                            value={bonus}
                            onChange={(e) => setBonus(e.target.value)}
                            className={`${INPUT} !w-20`}
                        />
                    </label>
                    <label className="flex items-center gap-2 text-sm text-zinc-400">
                        Joining letter
                        <GlassSelect
                            value={letter}
                            onChange={(e) => setLetter(e.target.value)}
                            className={INPUT}
                        >
                            <option value="">None</option>
                            {letterTemplates.map((t) => (
                                <option key={t.id} value={t.id}>
                                    {t.name}
                                </option>
                            ))}
                        </GlassSelect>
                    </label>
                    <label className="flex items-center gap-2 text-sm text-zinc-400">
                        <input
                            type="checkbox"
                            checked={recordsHours}
                            onChange={(e) => setRecordsHours(e.target.checked)}
                        />
                        Records extra hours
                    </label>
                    <label className="flex items-center gap-2 text-sm text-zinc-400">
                        after months
                        <input
                            type="number"
                            min={0}
                            max={120}
                            value={bonusMonths}
                            onChange={(e) => setBonusMonths(e.target.value)}
                            className={`${INPUT} !w-20`}
                        />
                    </label>
                </>
            )}
            <SaveAction
                label="Save"
                type="button"
                onClick={() =>
                    act(
                        'put',
                        saveUrl,
                        notice === ''
                            ? { name }
                            : {
                                  name,
                                  notice_period_days: Number(notice),
                                  ...(bonus === ''
                                      ? {}
                                      : {
                                            festival_bonus_percent:
                                                Number(bonus),
                                            festival_bonus_after_months:
                                                Number(bonusMonths),
                                            joining_template_id:
                                                letter === ''
                                                    ? null
                                                    : Number(letter),
                                            records_extra_hours: recordsHours,
                                        }),
                              },
                    )
                }
            />
            <BlockedButton
                type="button"
                className={GHOST}
                blocked={
                    item.employees_count > 0
                        ? `${people(item.employees_count)} still ${item.employees_count === 1 ? 'uses' : 'use'} this ${label.toLowerCase()}. Give them another one first.`
                        : null
                }
                onClick={async () =>
                    (await askDelete(item.name)) && act('delete', deleteUrl)
                }
            >
                Delete
            </BlockedButton>
            <span className="text-xs text-zinc-500">
                {item.employees_count} employee
                {item.employees_count === 1 ? '' : 's'}
            </span>
        </li>
    );
}

function AddRow({
    label,
    url,
    field = 'name',
}: {
    label: string;
    url: string;
    /** what the server calls the text (a checklist step has a title, the rest a name) */
    field?: string;
}) {
    const [name, setName] = useState('');

    return (
        <div className="mt-3 flex gap-2">
            <input
                aria-label={`New ${label}`}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={`New ${label}`}
                className={`${INPUT} max-w-xs`}
            />
            <button
                type="button"
                className={BUTTON}
                disabled={name.trim() === ''}
                onClick={() =>
                    router.post(
                        url,
                        { [field]: name },
                        {
                            preserveScroll: true,
                            // (only a name that was accepted is cleared: a refused one stays to be changed)
                            onSuccess: () => setName(''),
                        },
                    )
                }
            >
                Add
            </button>
        </div>
    );
}

function DepartmentRow({ department }: { department: Department }) {
    const [name, setName] = useState(department.name);
    const [active, setActive] = useState(department.is_active);
    const [leader, setLeader] = useState(
        String(department.team_leader_id ?? ''),
    );
    const routes = adminRoutes.employees.setup.departments;

    return (
        <li className="space-y-2 border-b border-white/5 pb-4 last:border-0">
            <div className="flex flex-wrap items-center gap-2">
                <input
                    aria-label="Department name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className={`${INPUT} max-w-xs`}
                />
                <label className="flex items-center gap-2 text-sm text-zinc-300">
                    <input
                        type="checkbox"
                        checked={active}
                        onChange={(e) => setActive(e.target.checked)}
                        className="h-4 w-4 accent-violet-500"
                    />
                    Active
                </label>
                <span className="text-xs text-zinc-500">
                    {department.employees} employee
                    {department.employees === 1 ? '' : 's'}
                </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
                <label
                    htmlFor={`leader_${department.id}`}
                    className="text-sm text-zinc-400"
                >
                    Team Leader
                </label>
                <GlassSelect
                    id={`leader_${department.id}`}
                    value={leader}
                    onChange={(e) => setLeader(e.target.value)}
                    className={`${INPUT} max-w-xs`}
                >
                    <option value="">
                        {department.candidates.length === 0
                            ? 'Add an employee first'
                            : 'Not chosen yet'}
                    </option>
                    {department.candidates.map((c) => (
                        <option key={c.id} value={c.id}>
                            {c.name}
                        </option>
                    ))}
                </GlassSelect>
                <SaveAction
                    label="Save"
                    type="button"
                    onClick={() =>
                        act('put', routes.update.url(department.id), {
                            name,
                            is_active: active,
                            team_leader_employee_id: leader || null,
                        })
                    }
                />
                <BlockedButton
                    type="button"
                    className={GHOST}
                    blocked={
                        department.employees > 0
                            ? `${people(department.employees)} ${department.employees === 1 ? 'is' : 'are'} in this department. Move them to another department first.`
                            : department.team_leader_id !== null
                              ? 'This department still has a Team Leader. Set Team Leader to "Not chosen yet" and save first.'
                              : null
                    }
                    onClick={async () =>
                        (await askDelete(department.name)) &&
                        act('delete', routes.destroy.url(department.id))
                    }
                >
                    Delete
                </BlockedButton>
            </div>
            {!department.team_leader && (
                <p className="text-xs text-amber-300">
                    This department has no Team Leader yet.
                </p>
            )}
        </li>
    );
}

function StepRow({ step }: { step: Step }) {
    const [title, setTitle] = useState(step.title);
    const routes = adminRoutes.employees.setup.checklist;

    return (
        <li className="flex flex-wrap items-center gap-2">
            <input
                aria-label="Checklist step"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className={`${INPUT} max-w-lg`}
            />
            <SaveAction
                label="Save"
                type="button"
                onClick={() =>
                    act('put', routes.update.url(step.id), { title })
                }
            />
            <button
                type="button"
                className={GHOST}
                onClick={async () =>
                    (await askDelete(step.title, 'Remove')) &&
                    act('delete', routes.destroy.url(step.id))
                }
            >
                Remove
            </button>
        </li>
    );
}

export default function OrganisationIndex({
    departments,
    designations,
    employmentTypes,
    checklist = [],
}: {
    departments: Department[];
    designations: Counted[];
    employmentTypes: Counted[];
    checklist?: Step[];
}) {
    const setup = adminRoutes.employees.setup;

    return (
        <div className="mx-auto max-w-4xl space-y-6">
            <div className="flex items-center justify-between">
                <h1 className="text-2xl font-bold text-white">
                    Departments and job titles
                </h1>
                <Link
                    href={adminRoutes.employees.index.url()}
                    className={QUIET}
                >
                    ← Employees
                </Link>
            </div>

            <section className={CARD}>
                <h2 className="mb-1 text-lg font-bold text-white">
                    Departments
                </h2>
                <p className="mb-4 text-sm text-zinc-400">
                    Each department has one Team Leader, chosen from the people
                    who work in it.
                </p>
                <ul className="space-y-4">
                    {departments.map((department) => (
                        <DepartmentRow
                            key={department.id}
                            department={department}
                        />
                    ))}
                </ul>
                <AddRow
                    label="department"
                    url={setup.departments.store.url()}
                />
            </section>

            <section className={CARD}>
                <h2 className="mb-3 text-lg font-bold text-white">
                    Job titles
                </h2>
                <ul className="space-y-2">
                    {designations.map((item) => (
                        <NameRow
                            key={item.id}
                            item={item}
                            label="Job title"
                            saveUrl={setup.designations.update.url(item.id)}
                            deleteUrl={setup.designations.destroy.url(item.id)}
                        />
                    ))}
                </ul>
                <AddRow
                    label="job title"
                    url={setup.designations.store.url()}
                />
            </section>

            <section className={CARD}>
                <h2 className="mb-3 text-lg font-bold text-white">
                    Employment types
                </h2>
                <ul className="space-y-2">
                    {employmentTypes.map((item) => (
                        <NameRow
                            key={item.id}
                            item={item}
                            label="Employment type"
                            saveUrl={setup.employmentTypes.update.url(item.id)}
                            deleteUrl={setup.employmentTypes.destroy.url(
                                item.id,
                            )}
                        />
                    ))}
                </ul>
                <AddRow
                    label="employment type"
                    url={setup.employmentTypes.store.url()}
                />
            </section>

            <section className={CARD}>
                <h2 className="mb-1 text-lg font-bold text-white">
                    Leaving checklist
                </h2>
                <p className="mb-3 text-sm text-zinc-400">
                    These steps are copied onto everyone who starts leaving.
                    Changes apply to people who start leaving from now on.
                </p>
                <ul className="space-y-2">
                    {checklist.map((step) => (
                        <StepRow key={step.id} step={step} />
                    ))}
                </ul>
                <AddRow
                    label="checklist step"
                    field="title"
                    url={setup.checklist.store.url()}
                />
            </section>
        </div>
    );
}

OrganisationIndex.layout = (page: ReactNode) => (
    <AdminLayout title="Departments and job titles" showErrors>
        {page}
    </AdminLayout>
);
