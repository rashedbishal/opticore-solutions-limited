<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Leads\Actions\TransferAdminLeads;
use App\Leads\Enums\LeadRole;
use App\Leads\Models\Lead;
use App\Leads\Models\LeadSource;
use App\Leads\Services\LeadPeople;
use App\Models\Admin;
use App\Models\Employee;
use App\Models\Role;
use App\Support\AdminPermissions;
use App\Support\AdminSections;
use App\Support\Audit\AuditLogger;
use App\Support\Orders\OrderNotifications;
use App\Support\Permissions\PermissionCatalogue;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;
use Inertia\Inertia;
use Inertia\Response;

class UserController extends Controller
{
    public function index(Request $request): Response
    {
        // (`?search[]=x` must not crash the page)
        $search = is_string($request->input('search')) ? trim($request->input('search')) : '';

        $admins = Admin::query()
            ->with(['roles.permissions', 'permissions'])
            ->when(! $this->actor()->isMotherAdmin(), fn ($query) => $query->where('is_super_admin', false))
            ->when($search !== '', function ($query) use ($search) {
                // any letter case, and % or _ are looked for as typed
                $like = '%'.addcslashes($search, '%_\\').'%';
                $query->where(fn ($q) => $q->where('name', 'ilike', $like)->orWhere('email', 'ilike', $like));
            })
            ->latest()
            ->paginate(10)
            ->withQueryString();

        $leadCounts = Lead::query()
            ->whereIn('assigned_to', collect($admins->items())->pluck('id'))
            ->groupBy('assigned_to')
            ->selectRaw('assigned_to, count(*) as total')
            ->pluck('total', 'assigned_to');

        // Only what the screen shows: not the lock counters, 2FA times, suspension notes or digest settings.
        $admins->through(fn (Admin $admin): array => [
            'id' => $admin->id,
            'name' => $admin->name,
            'email' => $admin->email,
            'is_super_admin' => (bool) $admin->is_super_admin,
            'full_access' => (bool) $admin->full_access,
            'created_at' => $admin->created_at?->toJSON(),
            'owned_leads_count' => (int) ($leadCounts[$admin->id] ?? 0),
        ]);

        return Inertia::render('Admin/User/Index', [
            'createOptions' => $this->actor()->isMotherAdmin() ? [
                'permissionOptions' => AdminPermissions::all(),
                'sectionOptions' => AdminSections::grantableOptions(),
                'roleOptions' => $this->roleOptions(),
                'scopedOptions' => AdminPermissions::scoped(),
                'leadRoleOptions' => $this->leadRoleOptions(),
                'leadSourceOptions' => $this->leadSourceOptions(),
            ] : null,
            'users' => $admins,
            'filters' => ['search' => $search],
            // People who can receive a deleted admin's leads.
            'leadReceivers' => app(LeadPeople::class)->assignableOptions(),
        ]);
    }

    public function create(): Response
    {
        $this->authorizeMotherAdminOnly();

        return Inertia::render('Admin/User/Create', [
            'permissionOptions' => AdminPermissions::all(),
            'sectionOptions' => AdminSections::grantableOptions(),
            'roleOptions' => $this->roleOptions(),
            'scopedOptions' => AdminPermissions::scoped(),
            'leadRoleOptions' => $this->leadRoleOptions(),
            'leadSourceOptions' => $this->leadSourceOptions(),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $this->authorizeMotherAdminOnly();

        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'email' => 'required|email|max:255|unique:admin.admins,email',
            'password' => ['required', 'string', 'max:200', Password::defaults()],
            'full_access' => 'sometimes|boolean',
            'permissions' => 'sometimes|array',
            'permissions.*' => ['string', Rule::in(AdminPermissions::grantableKeys())],
            'roles' => ['sometimes', 'array'],
            'roles.*' => ['string', Rule::in($this->roleOptions())],
            'section_roles' => ['sometimes', 'array'],
            'section_roles.*' => ['string', Rule::in(AdminSections::keys())],
            'lead_role' => ['nullable', Rule::enum(LeadRole::class)],
            'unassigned_lead_source_ids' => ['sometimes', 'array'],
            'unassigned_lead_source_ids.*' => ['string', Rule::in($this->leadSourceIds($request))],
        ]);

        $fullAccess = (bool) ($validated['full_access'] ?? false);
        [$sectionRoles, $permissions] = $this->normalizeAccess($fullAccess, $validated);

        $actor = $this->actor();
        $roles = $fullAccess ? [] : array_values(array_unique($validated['roles'] ?? []));

        // The leads side lives in the other database, so the two transactions are nested: a failure in either undoes both.
        DB::transaction(fn () => DB::connection('admin')->transaction(function () use ($validated, $fullAccess, $permissions, $sectionRoles, $roles, $actor): void {
            $admin = new Admin;
            $admin->fill([
                'name' => $validated['name'],
                'email' => $validated['email'],
                'password' => Hash::make($validated['password']),
                'full_access' => $fullAccess,
                'module_permissions' => $permissions,
                'section_roles' => $sectionRoles,
                // Independent of full_access: the mother admin always picks the
                // lead role explicitly.
                'lead_role' => $validated['lead_role'] ?? null,
            ]);
            // The mother admin chose this first password, so its owner replaces it at the first sign-in, and the
            // yearly-style expiry counts from today (SEC-09).
            $admin->forceFill(['must_change_password' => true, 'password_changed_at' => now()])->save();

            $admin->setCustomRoles($roles);
            app(AuditLogger::class)->record($admin, 'created', [], [
                'name' => $admin->name,
                'email' => $admin->email,
                'full_access' => $fullAccess,
                'roles' => $roles,
                'extra_permissions' => $permissions,
                'sections' => $sectionRoles,
                'lead_role' => $validated['lead_role'] ?? null,
                'created_by' => $actor->name,
            ]);
            $this->syncUnassignedLeadSources($admin, $validated['unassigned_lead_source_ids'] ?? []);
        }));

        return redirect()->route('admin.users.index')->with('success', 'Admin created. They choose their own password when they first sign in.');
    }

    public function edit(Admin $user): Response
    {
        $actor = $this->actor();

        // Only the mother admin can view or change their own account — other
        // admins cannot see, edit, or change the mother admin's password.
        abort_if($user->isMotherAdmin() && $actor->id !== $user->id, 403);

        $editingSelf = $actor->id === $user->id;

        return Inertia::render('Admin/User/Edit', [
            // Only what the form reads: not the lock counters, 2FA times, suspension notes or digest settings.
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'full_access' => (bool) $user->full_access,
                'lead_role' => $this->leadRoleValue($user),
            ],
            'permissionOptions' => AdminPermissions::all(),
            'sectionOptions' => AdminSections::grantableOptions(),
            'roleOptions' => $this->roleOptions(),
            'scopedOptions' => AdminPermissions::scoped(),
            // Extra permissions given to this person directly, the named roles they hold, and what the roles give
            'directPermissions' => $user->directPermissionNames(),
            'roleNames' => $user->customRoleNames(),
            'viaRoles' => array_values(array_diff($user->effectivePermissionNames(), $user->directPermissionNames())),
            // Roles as the form should show them (stored roles plus those
            // implied by modules the admin already holds).
            'sectionRoles' => $user->isMotherAdmin() ? [] : AdminSections::rolesFor($user),
            'leadRoleOptions' => $this->leadRoleOptions(),
            'leadSourceOptions' => $this->leadSourceOptions(),
            'unassignedLeadSourceIds' => DB::table('lead_source_unassigned_viewers')->where('admin_id', $user->id)->pluck('lead_source_id')->all(),
            'canEditProfile' => $actor->isMotherAdmin() || $editingSelf,
            'canEditPermissions' => $actor->isMotherAdmin() && ! $editingSelf,
            'isEditingSelf' => $editingSelf,
        ]);
    }

    public function update(Request $request, Admin $user): RedirectResponse
    {
        $actor = $this->actor();

        // Only the mother admin can update their own account — other admins
        // cannot see, edit, or change the mother admin's password.
        abort_if($user->isMotherAdmin() && $actor->id !== $user->id, 403);

        $editingSelf = $actor->id === $user->id;
        $canEditProfile = $actor->isMotherAdmin() || $editingSelf;
        $canEditPermissions = $actor->isMotherAdmin() && ! $editingSelf;

        $rules = [];

        if ($canEditProfile) {
            $rules['name'] = 'required|string|max:255';
            $rules['email'] = ['required', 'email', 'max:255', Rule::unique('admin.admins', 'email')->ignore($user->id)];
            $rules['password'] = ['nullable', 'string', 'max:200', Password::defaults()];
        }

        if ($canEditPermissions) {
            $rules['full_access'] = 'sometimes|boolean';
            $rules['permissions'] = 'sometimes|array';
            $rules['permissions.*'] = ['string', Rule::in(AdminPermissions::grantableKeys())];
            $rules['roles'] = ['sometimes', 'array'];
            $rules['roles.*'] = ['string', Rule::in($this->roleOptions())];
            $rules['section_roles'] = ['sometimes', 'array'];
            $rules['section_roles.*'] = ['string', Rule::in(AdminSections::keys())];
            $rules['lead_role'] = ['nullable', Rule::enum(LeadRole::class)];
            $rules['reason'] = ['nullable', 'string', 'max:500'];
            $rules['unassigned_lead_source_ids'] = ['sometimes', 'array'];
            $rules['unassigned_lead_source_ids.*'] = ['string', Rule::in($this->leadSourceIds($request))];
        }

        // An admin who may only open this screen cannot change anyone: say so instead of "Admin updated."
        if ($rules === []) {
            return redirect()->route('admin.users.index')->with('error', 'Nothing was changed. Only the mother admin can change another admin\'s details or access.');
        }

        $validated = $request->validate($rules);
        $payload = [];
        $newRoles = [];
        $newDirect = [];
        $accessBefore = [];

        if ($canEditProfile) {
            $payload['name'] = $validated['name'];
            $payload['email'] = $validated['email'];

            // Password is gated by canEditProfile too — only the mother
            // admin or the account owner may change it. Without this, an
            // admin holding only the "users" (Admins section) permission
            // could silently reset another regular admin's password and
            // hijack their account.
            if (! empty($validated['password'])) {
                $payload['password'] = Hash::make($validated['password']);
            }
        }

        if ($canEditPermissions && ! $user->isMotherAdmin()) {
            $fullAccess = (bool) ($validated['full_access'] ?? false);
            [$sectionRoles, $permissions] = $this->normalizeAccess($fullAccess, $validated);
            $payload['full_access'] = $fullAccess;
            $payload['module_permissions'] = $permissions;
            $payload['section_roles'] = $sectionRoles;
            $payload['lead_role'] = $validated['lead_role'] ?? null;

            // A change of access needs a reason, and the person is told (PRM-09).
            $newRoles = $fullAccess ? [] : array_values(array_unique($validated['roles'] ?? []));
            sort($newRoles);
            $newDirect = $permissions;
            sort($newDirect);
            // what the access was before, for the change history (the reason alone does not say what changed)
            $accessBefore = ['full_access' => (bool) $user->full_access, 'roles' => $user->customRoleNames(), 'extra_permissions' => $user->directPermissionNames(), 'sections' => $user->section_roles ?? [], 'lead_role' => $user->lead_role];
            $accessChanged = $payload['full_access'] !== (bool) $user->full_access
                || $newDirect != $user->directPermissionNames()
                || ($payload['section_roles'] ?? []) != ($user->section_roles ?? [])
                || $newRoles != $user->customRoleNames()
                || $payload['lead_role'] !== ($user->lead_role?->value ?? $user->lead_role);

            if ($accessChanged && blank($validated['reason'] ?? null)) {
                return back()->withErrors(['reason' => 'Write why you are changing this person\'s access.'])->withInput();
            }
        }

        // The yearly-style password expiry counts from this change, not from the old one (SEC-09).
        if (isset($payload['password'])) {
            $user->forceFill(['password_changed_at' => now()]);
        }

        // All or nothing (the leads side is in the other database, so the two transactions are nested). The person is
        // told only once everything is saved.
        $accessChanged = $accessChanged ?? false;

        $notice = DB::transaction(fn (): ?array => DB::connection('admin')->transaction(function () use ($user, $payload, $canEditPermissions, $newRoles, $newDirect, $accessBefore, $validated, $actor, $accessChanged): ?array {
            $notice = null;
            $user->update($payload);

            if ($canEditPermissions && ! $user->isMotherAdmin()) {
                $user->setCustomRoles($newRoles);
            }

            if ($accessChanged) {
                $accessAfter = ['full_access' => $payload['full_access'], 'roles' => $newRoles, 'extra_permissions' => $newDirect, 'sections' => $payload['section_roles'] ?? [], 'lead_role' => $payload['lead_role']];
                app(AuditLogger::class)->record($user, 'updated', ['access' => $accessBefore], ['access' => $accessAfter, 'access_changed_by' => $actor->name], $validated['reason']);
                $notice = ["{$actor->name} changed what you can open. Reason: {$validated['reason']}"];
            }

            if ($canEditPermissions && ! $user->isMotherAdmin()) {
                $this->syncUnassignedLeadSources($user, $validated['unassigned_lead_source_ids'] ?? []);
            }

            return $notice;
        }));

        if ($notice !== null) {
            app(OrderNotifications::class)->toStaff($user, 'Your access was changed', 'Your access changed', $notice, 'Open', url('/admin'));
        }

        return redirect()->route('admin.users.index')->with('success', 'Admin updated.');
    }

    public function destroy(Request $request, Admin $user, TransferAdminLeads $transferLeads, LeadPeople $people): RedirectResponse
    {
        $this->authorizeMotherAdminOnly();

        if ($this->actor()->id === $user->id) {
            return back()->with('error', 'You cannot delete your own account.');
        }

        // The database removes an employee record together with its account, and with it the person's documents and
        // history. Someone who works here is offboarded or suspended, never deleted.
        if (Employee::withTrashed()->where('admin_id', $user->id)->exists()) {
            return back()->with('error', 'This account belongs to an employee, so it cannot be deleted: their records would be lost. Offboard or suspend them under Employees instead.');
        }

        // Leads they still own go to whoever the mother admin picked.
        $receiver = null;

        if (Lead::query()->where('assigned_to', $user->id)->exists()) {
            $receiverId = (int) $request->input('transfer_to');
            $receiver = $receiverId !== $user->id ? $people->findLeadUser($receiverId) : null;

            if ($receiver === null) {
                return back()->with('error', 'Choose who should receive this admin\'s leads before deleting.');
            }
        }

        $actor = $this->actor();

        // All or nothing: the leads move, the sign-ins end and the account goes together, or none of it happens.
        DB::transaction(fn () => DB::connection('admin')->transaction(function () use ($transferLeads, $user, $receiver, $actor): void {
            $transferLeads->handle($user, $receiver, $actor);

            // Their sign-ins and app tokens go with the account.
            DB::connection('admin')->table('admin_sessions')->where('admin_id', $user->id)->whereNull('ended_at')->update(['ended_at' => now()]);
            $user->tokens()->delete();

            app(AuditLogger::class)->record($user, 'deleted', [
                'name' => $user->name,
                'email' => $user->email,
                'full_access' => (bool) $user->full_access,
                'roles' => $user->customRoleNames(),
                'extra_permissions' => $user->directPermissionNames(),
                'lead_role' => $this->leadRoleValue($user),
            ], ['deleted_by' => $actor->name]);

            $user->delete();
        }));

        return back()->with('success', 'Admin deleted.');
    }

    /**
     * Section roles and module permissions as they get stored. Full access
     * clears both (it already grants every section and module). Otherwise
     * every granted module also adds its section's role, so a module can never
     * be granted without the section it lives in.
     *
     * @param  array<string, mixed>  $validated
     * @return array{0: array<int, string>, 1: array<int, string>}
     */
    private function normalizeAccess(bool $fullAccess, array $validated): array
    {
        if ($fullAccess) {
            return [[], []];
        }

        $permissions = array_values(array_unique($validated['permissions'] ?? []));
        $sectionRoles = $validated['section_roles'] ?? [];

        foreach ($permissions as $key) {
            $sectionRoles[] = AdminSections::sectionOf($key);
        }

        $sectionRoles = array_values(array_filter(
            AdminSections::keys(),
            fn (string $key): bool => in_array($key, $sectionRoles, true),
        ));

        return [$sectionRoles, $permissions];
    }

    /** @return array<int, string> names of the roles that can be given (not the empty section roles) */
    private function roleOptions(): array
    {
        PermissionCatalogue::ensure();

        return Role::query()->orderBy('name')->pluck('name')
            ->reject(fn (string $name): bool => PermissionCatalogue::isSectionRole($name))
            ->values()->all();
    }

    private function actor(): Admin
    {
        /** @var Admin */
        return Auth::guard('admin')->user();
    }

    private function leadRoleValue(Admin $admin): ?string
    {
        $role = $admin->getAttribute('lead_role');

        return $role instanceof LeadRole ? $role->value : (is_string($role) ? $role : null);
    }

    /**
     * Abort with 403 unless the acting admin is the mother admin.
     * Used to gate create/store/destroy, which are mother-admin-only.
     */
    private function authorizeMotherAdminOnly(): void
    {
        abort_unless($this->actor()->isMotherAdmin(), 403);
    }

    /**
     * @return array<int, array{value: string, label: string}>
     */
    private function leadRoleOptions(): array
    {
        return array_map(
            fn (LeadRole $role): array => ['value' => $role->value, 'label' => $role->label()],
            LeadRole::cases(),
        );
    }

    /**
     * @return array<int, array{id: string, name: string}>
     */
    private function leadSourceOptions(): array
    {
        return LeadSource::query()->orderBy('name')->get(['id', 'name'])
            ->map(fn (LeadSource $source): array => ['id' => $source->id, 'name' => $source->name])
            ->all();
    }

    /**
     * The sources a form may name, read once however many it names.
     *
     * @return array<int, string>
     */
    private function leadSourceIds(Request $request): array
    {
        return $request->filled('unassigned_lead_source_ids') ? LeadSource::query()->pluck('id')->all() : [];
    }

    /**
     * Unowned-lead access only applies to agents; any other role clears it.
     *
     * @param  array<int, string>  $sourceIds
     */
    private function syncUnassignedLeadSources(Admin $admin, array $sourceIds): void
    {
        DB::table('lead_source_unassigned_viewers')->where('admin_id', $admin->id)->delete();

        if ($admin->lead_role !== LeadRole::Agent) {
            return;
        }

        DB::table('lead_source_unassigned_viewers')->insert(array_map(fn (string $sourceId): array => [
            'lead_source_id' => $sourceId,
            'admin_id' => $admin->id,
            'created_at' => now(),
            'updated_at' => now(),
        ], array_values(array_unique($sourceIds))));
    }
}
