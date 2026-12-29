import type { ReactNode } from 'react';
import { router, useForm } from '@inertiajs/react';
import { useRef, useState } from 'react';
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
    const [editing, setEditing] = useState<Role | null>(null);
    const formPanel = useRef<HTMLDivElement>(null);
    const form = useForm({
        name: '',
        permissions: [] as string[],
        reason: '',
    });

    const start = (role: Role | null) => {
        setEditing(role);
        form.setData({
            name: role?.name ?? '',
            permissions: role?.permissions ?? [],
            reason: '',
        });
        form.clearErrors();

        // Below the wide layout the form sits under the list, out of sight: bring it into view (gently, unless motion is reduced).
        if (!window.matchMedia('(min-width: 1024px)').matches) {
            formPanel.current?.scrollIntoView({
                behavior: window.matchMedia('(prefers-reduced-motion: reduce)')
                    .matches
                    ? 'auto'
                    : 'smooth',
                block: 'start',
            });
        }
    };

    const toggle = (key: string, on: boolean) =>
        form.setData(
            'permissions',
            on
                ? [...form.data.permissions, key]
                : form.data.permissions.filter((k) => k !== key),
        );

    const save = () => {
        const options = {
            preserveScroll: true,
            onSuccess: () => start(null),
        };

        if (editing) {
            form.put(`/admin/roles/${editing.id}`, options);
        } else {
            form.post('/admin/roles', options);
        }
    };

    return (
        <div className="mx-auto max-w-5xl space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-white">Roles</h1>
                <p className="mt-1 text-sm text-zinc-400">
                    A role is a named bundle of permissions. Give a person a
                    role, then add any extra permissions they need. A permission
                    cannot be taken away from one person alone: give them a
                    different role instead.
                </p>
            </div>

            <div className="grid gap-6 lg:grid-cols-[18rem_1fr]">
                <div className="space-y-2">
                    <button
                        type="button"
                        onClick={() => start(null)}
                        className="w-full rounded-xl bg-gradient-to-r from-violet-600 to-cyan-500 px-4 py-2.5 text-sm font-semibold text-white"
                    >
                        + New role
                    </button>
                    {roles.length === 0 && (
                        <p className="text-sm text-zinc-500">No roles yet.</p>
                    )}
                    {roles.map((role) => (
                        <div
                            key={role.id}
                            className="rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-4"
                        >
                            <p className="font-semibold text-white">
                                {role.name}
                            </p>
                            <p className="text-xs text-zinc-500">
                                {role.permissions.length}{' '}
                                {role.permissions.length === 1
                                    ? 'permission'
                                    : 'permissions'}{' '}
                                · {role.people}{' '}
                                {role.people === 1 ? 'person' : 'people'}
                            </p>
                            <div className="mt-3 flex gap-2">
                                <button
                                    type="button"
                                    onClick={() => start(role)}
                                    className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-white"
                                >
                                    Edit
                                </button>
                                <button
                                    type="button"
                                    onClick={async () => {
                                        const reason = await askWhy(
                                            `Why are you deleting the role "${role.name}"?`,
                                            {
                                                detail: `${role.people} people hold it. They will be told, and the reason is kept in the history.`,
                                                yes: 'Delete role',
                                                danger: true,
                                            },
                                        );

                                        if (reason !== null) {
                                            router.delete(
                                                `/admin/roles/${role.id}`,
                                                {
                                                    data: { reason },
                                                    preserveScroll: true,
                                                },
                                            );
                                        }
                                    }}
                                    className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-red-400"
                                >
                                    Delete
                                </button>
                            </div>
                        </div>
                    ))}
                </div>

                <div
                    ref={formPanel}
                    className="scroll-mt-20 rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-6"
                >
                    <h2 className="mb-4 text-lg font-semibold text-white">
                        {editing ? `Edit "${editing.name}"` : 'New role'}
                    </h2>
                    <label className={LABEL} htmlFor="role-name">
                        Name
                    </label>
                    <input
                        id="role-name"
                        value={form.data.name}
                        onChange={(e) => form.setData('name', e.target.value)}
                        className={INPUT}
                        placeholder="For example: HR officer"
                    />
                    {form.errors.name && (
                        <p className="mt-1 text-xs text-red-400">
                            {form.errors.name}
                        </p>
                    )}

                    <div className="mt-6 space-y-4">
                        {sectionOptions
                            .filter((s) => s.modules.length > 0)
                            .map((section) => (
                                <div key={section.key}>
                                    <p className={LABEL}>{section.label}</p>
                                    <div className="grid gap-2 sm:grid-cols-2">
                                        {section.modules.map((m) => (
                                            <label
                                                key={m.key}
                                                className="flex items-center gap-3 text-sm text-zinc-300"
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
                                </div>
                            ))}

                        <div>
                            <p className={LABEL}>Scoped permissions</p>
                            <p className="mb-2 text-xs text-zinc-500">
                                The reach is part of the name: "own team" and
                                "everyone" are different permissions.
                            </p>
                            <div className="grid gap-2 sm:grid-cols-2">
                                {scopedOptions.map((m) => (
                                    <label
                                        key={m.key}
                                        className="flex items-center gap-3 text-sm text-zinc-300"
                                    >
                                        <input
                                            type="checkbox"
                                            checked={form.data.permissions.includes(
                                                m.key,
                                            )}
                                            onChange={(e) =>
                                                toggle(m.key, e.target.checked)
                                            }
                                        />
                                        {m.label}
                                    </label>
                                ))}
                            </div>
                        </div>
                    </div>

                    {editing && (
                        <div className="mt-6">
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
                                <p className="mt-1 text-xs text-red-400">
                                    {form.errors.reason}
                                </p>
                            )}
                        </div>
                    )}

                    <div className="mt-6 flex gap-3">
                        <SaveAction
                            label={editing ? 'Save role' : 'Create role'}
                            type="button"
                            onClick={save}
                            disabled={
                                form.processing ||
                                form.data.name.trim() === '' ||
                                (editing !== null &&
                                    form.data.reason.trim() === '')
                            }
                        />
                        {editing && (
                            <CancelAction
                                label="Cancel"
                                onClick={() => start(null)}
                            />
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}

RolesIndex.layout = (page: ReactNode) => (
    <AdminLayout title="Roles">{page}</AdminLayout>
);
