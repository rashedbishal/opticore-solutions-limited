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

export interface Props {
    permissionOptions: { key: string; label: string }[];
    sectionOptions: SectionOption[];
    roleOptions: string[];
    scopedOptions: ScopedOption[];
    leadRoleOptions: { value: LeadRoleValue; label: string }[];
    leadSourceOptions: { id: string; name: string }[];
}

export function UserForm({
    permissionOptions,
    sectionOptions,
    roleOptions,
    scopedOptions,
    leadRoleOptions,
    leadSourceOptions,
    onDone,
}: Props & { onDone?: () => void }) {
    const [errorMessages, setErrorMessages] = useState<string[]>([]);
    const { data, setData, post, processing } = useForm({
        name: '',
        email: '',
        password: '',
        full_access: false as boolean,
        permissions: [] as string[],
        section_roles: [] as string[],
        roles: [] as string[],
        lead_role: null as LeadRoleValue | null,
        unassigned_lead_source_ids: [] as string[],
    });

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        const v: string[] = [];

        if (!data.name.trim()) {
            v.push('Name is required.');
        }

        if (!data.email.trim()) {
            v.push('Email address is required.');
        }

        if (!data.password) {
            v.push('Password is required.');
        } else if (data.password.length < 8) {
            v.push('Password must be at least 8 characters.');
        }

        if (v.length > 0) {
            setErrorMessages(v);

            return;
        }

        post(adminRoutes.users.store.url(), {
            preserveScroll: true,
            onSuccess: () => onDone?.(),
            onError: (errs) =>
                setErrorMessages(
                    Object.values(errs).filter(Boolean) as string[],
                ),
        });
    };

    return (
        <div className={onDone ? '' : 'mx-auto max-w-2xl'}>
            <CmsErrorDialog
                messages={errorMessages}
                onClose={() => setErrorMessages([])}
            />
            {!onDone && (
                <h1 className="mb-6 text-2xl font-bold text-white">
                    Create Admin
                </h1>
            )}
            <div
                className={
                    onDone
                        ? ''
                        : 'relative overflow-hidden rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-6 backdrop-blur-sm'
                }
            >
                <form onSubmit={submit} className="space-y-6">
                    <div>
                        <label className="mb-1.5 block font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/70 uppercase">
                            Name
                        </label>
                        <input
                            aria-label="Name"
                            type="text"
                            value={data.name}
                            onChange={(e) => setData('name', e.target.value)}
                            className="block w-full rounded-lg border border-white/8 bg-white/4 px-4 py-2.5 text-sm text-white placeholder-white/20 transition-all outline-none focus:border-violet-500/50 focus:bg-violet-500/5"
                        />
                    </div>

                    <div>
                        <label className="mb-1.5 block font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/70 uppercase">
                            Email
                        </label>
                        <input
                            aria-label="Email"
                            type="email"
                            autoComplete="off"
                            value={data.email}
                            onChange={(e) => setData('email', e.target.value)}
                            className="block w-full rounded-lg border border-white/8 bg-white/4 px-4 py-2.5 text-sm text-white placeholder-white/20 transition-all outline-none focus:border-violet-500/50 focus:bg-violet-500/5"
                        />
                    </div>

                    <div>
                        <label className="mb-1.5 block font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/70 uppercase">
                            Password
                        </label>
                        <input
                            aria-label="Password"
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

                    <PermissionCheckboxGroup
                        roleOptions={roleOptions}
                        roles={data.roles}
                        onRolesChange={(roles) => setData('roles', roles)}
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
                        onChange={(value) => setData('lead_role', value)}
                        sourceOptions={leadSourceOptions}
                        unassignedSourceIds={data.unassigned_lead_source_ids}
                        onUnassignedSourcesChange={(ids) =>
                            setData('unassigned_lead_source_ids', ids)
                        }
                    />

                    <div className="flex justify-end gap-4 border-t border-violet-500/10 pt-4">
                        {onDone ? (
                            <CancelAction onClick={onDone} label="Cancel" />
                        ) : (
                            <CancelAction
                                href={adminRoutes.users.index.url()}
                                label="Cancel"
                            />
                        )}
                        <SaveAction
                            label="Save Admin"
                            disabled={processing}
                            processing={processing}
                        />
                    </div>
                </form>
            </div>
        </div>
    );
}

export default function UserCreate(props: Props) {
    return <UserForm {...props} />;
}

UserCreate.layout = (page: ReactNode) => (
    <AdminLayout title="Add Admin">{page}</AdminLayout>
);
