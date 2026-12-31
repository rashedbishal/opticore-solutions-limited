import type { FormEvent, ReactNode } from 'react';
import { router, useForm } from '@inertiajs/react';
import { Plus, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { CmsDialogActions } from '@/components/Admin/CmsDialog';
import CmsModal from '@/components/Admin/CmsModal';
import { CancelAction, SaveAction } from '@/components/Admin/RowActions';
import AdminLayout from '@/components/Layout/AdminLayout';
import { askWhy } from '@/lib/ask';

interface Role {
    id: number;
    name: string;
    permissions: string[];
    people: number;
}

interface Section {
    key: string;
    label: string;
    modules: { key: string; label: string }[];
}

interface Scoped {
    key: string;
    label: string;
    group: string;
}

interface Props {
    roles: Role[];
    sectionOptions: Section[];
    scopedOptions: Scoped[];
}

const INPUT =
    'block w-full rounded-lg border border-white/8 bg-white/4 px-4 py-2.5 text-sm text-white outline-none';
const LABEL =
    'mb-1.5 block font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/70 uppercase';

export default function RolesIndex({
    roles,
    sectionOptions,
    scopedOptions,
}: Props) {
    // the role in the modal: null for a new one; `open` says whether the modal is up
    const [editing, setEditing] = useState<Role | null>(null);
    const [open, setOpen] = useState(false);
    const form = useForm({
        name: '',
        permissions: [] as string[],
        reason: '',
    });

    const start = (role: Role | null) => {
        setEditing(role);
        setOpen(true);
        form.setData({
            name: role?.name ?? '',
            permissions: role?.permissions ?? [],
            reason: '',
        });
        form.clearErrors();
    };
    const close = () => setOpen(false);

    const toggle = (key: string, on: boolean) =>
        form.setData(
            'permissions',
            on
                ? [...form.data.permissions, key]
                : form.data.permissions.filter((k) => k !== key),
        );

    const incomplete =
        form.data.name.trim() === '' ||
        (editing !== null && form.data.reason.trim() === '');

    const save = (event: FormEvent) => {
        event.preventDefault();

        if (form.processing || incomplete) {
            return;
        }

        const options = { preserveScroll: true, onSuccess: close };

        if (editing) {
            form.put(`/admin/roles/${editing.id}`, options);
        } else {
            form.post('/admin/roles', options);
        }
    };

    const remove = async (role: Role) => {
        const reason = await askWhy(
            `Why are you deleting the role "${role.name}"?`,
            {
                detail: `${role.people} people hold it. They will be told, and the reason is kept in the history.`,
                yes: 'Delete role',
                danger: true,
            },
        );

        if (reason !== null) {
            router.delete(`/admin/roles/${role.id}`, {
                data: { reason },
                preserveScroll: true,
            });
        }
    };

    const groups = [
        ...sectionOptions
            .filter((s) => s.modules.length > 0)
            .map((s) => ({ key: s.key, label: s.label, items: s.modules })),
        { key: 'scoped', label: 'Scoped permissions', items: scopedOptions },
    ];

    return (
        <div className="mx-auto max-w-5xl space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0 flex-1 basis-72">
                    <h1 className="text-2xl font-bold text-white">Roles</h1>
                    <p className="mt-1 text-sm text-zinc-400">
                        A role is a named bundle of permissions. Give a person a
                        role, then add any extra permissions they need. A
                        permission cannot be taken away from one person alone:
                        give them a different role instead.
                    </p>
                </div>
                <button
                    type="button"
                    onClick={() => start(null)}
                    className="inline-flex min-h-11 items-center gap-2 rounded-full bg-gradient-to-r from-violet-600 to-cyan-500 px-5 text-sm font-semibold text-white"
                >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    New role
                </button>
            </div>

            {roles.length === 0 ? (
                <div className="flex flex-col items-center gap-3 rounded-xl border border-violet-500/15 bg-[#060c1a]/80 px-6 py-12 text-center">
                    <ShieldCheck
                        className="h-8 w-8 text-zinc-500"
                        aria-hidden="true"
                    />
                    <p className="text-sm text-zinc-400">
                        No roles yet. Make the first one with “New role”.
                    </p>
                </div>
            ) : (
                <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    {roles.map((role) => (
                        <li
                            key={role.id}
                            className="flex flex-col rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-5"
                        >
                            <h2 className="font-semibold break-words text-white">
                                {role.name}
                            </h2>
                            <p className="mt-1 text-xs text-zinc-500">
                                {role.permissions.length}{' '}
                                {role.permissions.length === 1
                                    ? 'permission'
                                    : 'permissions'}{' '}
                                · {role.people}{' '}
                                {role.people === 1 ? 'person' : 'people'}
                            </p>
                            <div className="mt-auto flex gap-2 pt-4">
                                <button
                                    type="button"
                                    aria-label={`Edit ${role.name}`}
                                    onClick={() => start(role)}
                                    className="rounded-full border border-white/10 bg-white/[0.04] px-4 py-2 text-xs font-semibold text-white"
                                >
                                    Edit
                                </button>
                                <button
                                    type="button"
                                    aria-label={`Delete ${role.name}`}
                                    onClick={() => remove(role)}
                                    className="rounded-full border border-white/10 bg-white/[0.04] px-4 py-2 text-xs font-semibold text-red-400"
                                >
                                    Delete
                                </button>
                            </div>
                        </li>
                    ))}
                </ul>
            )}

            <CmsModal
                open={open}
                onClose={close}
                label={editing ? `Edit role ${editing.name}` : 'New role'}
                className="max-w-3xl"
            >
                <form onSubmit={save}>
                    <h2 className="mb-4 text-lg font-bold text-white">
                        {editing ? `Edit "${editing.name}"` : 'New role'}
                    </h2>
                    <label className={LABEL} htmlFor="role-name">
                        Name
                    </label>
                    <input
                        id="role-name"
                        autoFocus
                        value={form.data.name}
                        onChange={(e) => form.setData('name', e.target.value)}
                        className={INPUT}
                        placeholder="For example: HR officer"
                    />
                    {form.errors.name && (
                        <p className="mt-1 text-xs text-red-400" role="alert">
                            {form.errors.name}
                        </p>
                    )}

                    <p className="mt-5 mb-2 text-sm font-semibold text-white">
                        Permissions{' '}
                        <span className="font-normal text-zinc-500">
                            ({form.data.permissions.length} chosen)
                        </span>
                    </p>
                    {form.errors.permissions && (
                        <p className="mb-2 text-xs text-red-400" role="alert">
                            {form.errors.permissions}
                        </p>
                    )}
                    {/* the list scrolls by itself, so the name above and the buttons below stay in sight */}
                    <div
                        className="max-h-[46dvh] space-y-5 overflow-y-auto overscroll-contain pr-2 [@media(max-height:500px)]:max-h-none"
                        data-lenis-prevent
                    >
                        {groups.map((group) => (
                            <fieldset key={group.key}>
                                <legend className={LABEL}>{group.label}</legend>
                                {group.key === 'scoped' && (
                                    <p className="mb-2 text-xs text-zinc-500">
                                        The reach is part of the name: "own
                                        team" and "everyone" are different
                                        permissions.
                                    </p>
                                )}
                                <div className="grid gap-x-4 gap-y-2 sm:grid-cols-2 md:grid-cols-3">
                                    {group.items.map((m) => (
                                        <label
                                            key={m.key}
                                            className="flex min-h-8 items-center gap-3 text-sm text-zinc-300"
                                        >
                                            <input
                                                type="checkbox"
                                                checked={form.data.permissions.includes(
                                                    m.key,
                                                )}
                                                onChange={(e) =>
                                                    toggle(
                                                        m.key,
                                                        e.target.checked,
                                                    )
                                                }
                                            />
                                            {m.label}
                                        </label>
                                    ))}
                                </div>
                            </fieldset>
                        ))}
                    </div>

                    {editing && (
                        <div className="mt-5">
                            <label className={LABEL} htmlFor="role-reason">
                                Why are you changing this role?
                            </label>
                            <textarea
                                id="role-reason"
                                rows={2}
                                maxLength={500}
                                value={form.data.reason}
                                onChange={(e) =>
                                    form.setData('reason', e.target.value)
                                }
                                className={INPUT}
                                placeholder="Everyone who holds this role is told, and the reason is kept in the history."
                            />
                            {form.errors.reason && (
                                <p
                                    className="mt-1 text-xs text-red-400"
                                    role="alert"
                                >
                                    {form.errors.reason}
                                </p>
                            )}
                        </div>
                    )}

                    <CmsDialogActions>
                        <CancelAction label="Cancel" onClick={close} />
                        <SaveAction
                            label={editing ? 'Save role' : 'Create role'}
                            disabled={form.processing || incomplete}
                        />
                    </CmsDialogActions>
                </form>
            </CmsModal>
        </div>
    );
}

RolesIndex.layout = (page: ReactNode) => (
    <AdminLayout title="Roles">{page}</AdminLayout>
);
