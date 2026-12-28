import type { LeadRoleValue } from '@/components/Admin/LeadRoleCheckboxGroup';
import type { SectionOption } from '@/components/Admin/PermissionCheckboxGroup';
import type { ScopedOption } from '@/components/Admin/PermissionCheckboxGroup';
import type { FormEventHandler, ReactNode } from 'react';
import { useForm } from '@inertiajs/react';

import { useState } from 'react';
import { CmsErrorDialog } from '@/components/Admin/CmsErrorDialog';
import { LeadRoleCheckboxGroup } from '@/components/Admin/LeadRoleCheckboxGroup';
import { PermissionCheckboxGroup } from '@/components/Admin/PermissionCheckboxGroup';
import { CancelAction, SaveAction } from '@/components/Admin/RowActions';
import AdminLayout from '@/components/Layout/AdminLayout';
import adminRoutes from '@/routes/admin';

interface Props {
    user: {
        id: number;
        name: string;
        email: string;
        full_access: boolean;
        permissions: string[] | null;
        lead_role: LeadRoleValue | null;
    };
    permissionOptions: { key: string; label: string }[];
    sectionOptions: SectionOption[];
    sectionRoles: string[];
    roleOptions: string[];
    roleNames: string[];
    viaRoles: string[];
    directPermissions: string[];
    scopedOptions: ScopedOption[];
    leadRoleOptions: { value: LeadRoleValue; label: string }[];
    leadSourceOptions: { id: string; name: string }[];
    unassignedLeadSourceIds: string[];
    canEditProfile: boolean;
    canEditPermissions: boolean;
    isEditingSelf: boolean;
}

export default function UserEdit({
    user,
    permissionOptions,
    sectionOptions,
    sectionRoles,
    roleOptions,
    roleNames,
    viaRoles,
    directPermissions,
    scopedOptions,
    leadRoleOptions,
    leadSourceOptions,
    unassignedLeadSourceIds,
    canEditProfile,
    canEditPermissions,
    isEditingSelf,
}: Props) {
    const [errorMessages, setErrorMessages] = useState<string[]>([]);
    const { data, setData, put, processing, errors } = useForm({
        reason: '',
        name: user.name,
        email: user.email,
        password: '',
        full_access: user.full_access,
        permissions: directPermissions,
        roles: roleNames,
        section_roles: sectionRoles,
        lead_role: user.lead_role,
        unassigned_lead_source_ids: unassignedLeadSourceIds,
    });

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        const v: string[] = [];

        if (canEditProfile) {
            if (!data.name.trim()) {
                v.push('Name is required.');
            }

            if (!data.email.trim()) {
                v.push('Email address is required.');
            }
        }

        if (data.password && data.password.length < 8) {
            v.push('New password must be at least 8 characters.');
        }

        if (v.length > 0) {
            setErrorMessages(v);

            return;
        }

        put(adminRoutes.users.update.url(user.id), {
            onError: (errs) =>
                setErrorMessages(
                    Object.values(errs).filter(Boolean) as string[],
                ),
        });
    };

    return (
        <div className="mx-auto max-w-2xl">
            <CmsErrorDialog
                messages={errorMessages}
                onClose={() => setErrorMessages([])}
            />
            <h1 className="mb-6 text-2xl font-bold text-white">Edit Admin</h1>
            <div className="relative overflow-hidden rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-6 backdrop-blur-sm">
                <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-violet-500/40 to-transparent" />
                <form onSubmit={submit} className="space-y-6">
                    {canEditProfile ? (
                        <>
                            <div>
                                <label
                                    htmlFor="user-edit-name"
                                    className="mb-1.5 block font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/70 uppercase"
                                >
                                    Name
                                </label>
                                <input
                                    id="user-edit-name"
                                    aria-label="Name"
                                    type="text"
                                    value={data.name}
                                    onChange={(e) =>
                                        setData('name', e.target.value)
                                    }
                                    className="block w-full rounded-lg border border-white/8 bg-white/4 px-4 py-2.5 text-sm text-white placeholder-white/20 transition-all outline-none focus:border-violet-500/50 focus:bg-violet-500/5"
                                />
                            </div>

                            <div>
                                <label
                                    htmlFor="user-edit-email"
                                    className="mb-1.5 block font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/70 uppercase"
                                >
                                    Email
                                </label>
                                <input
                                    id="user-edit-email"
                                    aria-label="Email"
                                    type="email"
                                    autoComplete="off"
                                    value={data.email}
                                    onChange={(e) =>
                                        setData('email', e.target.value)
                                    }
                                    className="block w-full rounded-lg border border-white/8 bg-white/4 px-4 py-2.5 text-sm text-white placeholder-white/20 transition-all outline-none focus:border-violet-500/50 focus:bg-violet-500/5"
                                />
                            </div>

                            <div>
                                <label
                                    htmlFor="user-edit-password"
                                    className="mb-1.5 block font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/70 uppercase"
                                >
                                    Password (Leave blank to keep current)
                                </label>
                                <input
                                    id="user-edit-password"
                                    aria-label="Password (Leave blank to keep current)"
                                    type="password"
                                    autoComplete="new-password"
                                    value={data.password}
                                    onChange={(e) =>
                                        setData('password', e.target.value)
                                    }
                                    className="block w-full rounded-lg border border-white/8 bg-white/4 px-4 py-2.5 text-sm text-white placeholder-white/20 transition-all outline-none focus:border-violet-500/50 focus:bg-violet-500/5"
                                    minLength={8}
                                />
                            </div>
                        </>
                    ) : (
                        <p className="text-sm text-zinc-500">
                            You don&apos;t have permission to modify this
                            admin&apos;s profile, password, or permissions.
                        </p>
                    )}

                    {canEditPermissions ? (
                        <>
                            <label className="mb-4 block text-sm text-zinc-300">
                                Why are you changing their access? (needed if
                                you change it)
                                <input
                                    value={data.reason}
                                    onChange={(e) =>
                                        setData('reason', e.target.value)
                                    }
                                    className="mt-1 block w-full rounded-lg border border-white/8 bg-white/4 px-3 py-2 text-white"
                                />
                                {errors.reason && (
                                    <span className="text-xs text-red-400">
                                        {errors.reason}
                                    </span>
                                )}
                            </label>
                            <PermissionCheckboxGroup
                                roleOptions={roleOptions}
                                roles={data.roles}
                                onRolesChange={(roles) =>
                                    setData('roles', roles)
                                }
                                viaRoles={viaRoles}
                                scopedOptions={scopedOptions}
                                options={permissionOptions}
                                sections={sectionOptions}
                                sectionRoles={data.section_roles}
                                onSectionRolesChange={(roles) =>
                                    setData('section_roles', roles)
                                }
                                fullAccess={data.full_access}
                                permissions={data.permissions}
                                onFullAccessChange={(value) =>
                                    setData('full_access', value)
                                }
                                onPermissionsChange={(permissions) =>
                                    setData('permissions', permissions)
                                }
                            />
                            <LeadRoleCheckboxGroup
                                options={leadRoleOptions}
                                value={data.lead_role}
                                onChange={(value) =>
                                    setData('lead_role', value)
                                }
                                sourceOptions={leadSourceOptions}
                                unassignedSourceIds={
                                    data.unassigned_lead_source_ids
                                }
                                onUnassignedSourcesChange={(ids) =>
                                    setData('unassigned_lead_source_ids', ids)
                                }
                            />
                        </>
                    ) : (
                        <p className="border-t border-violet-500/10 pt-5 text-sm text-zinc-500">
                            {isEditingSelf
                                ? 'You cannot change your own permissions.'
                                : "Only the primary administrator can change this admin's permissions."}
                        </p>
                    )}

                    <div className="flex justify-end gap-4 border-t border-violet-500/10 pt-4">
                        <CancelAction
                            href={adminRoutes.users.index.url()}
                            label="Cancel"
                        />
                        {canEditProfile && (
                            <SaveAction
                                label="Update Admin"
                                disabled={processing}
                                processing={processing}
                            />
                        )}
                    </div>
                </form>
            </div>
        </div>
    );
}

UserEdit.layout = (page: ReactNode) => (
    <AdminLayout title="Edit Admin">{page}</AdminLayout>
);
