<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Admin;
use App\Models\Role;
use App\Support\AdminPermissions;
use App\Support\AdminSections;
use App\Support\Audit\AuditLogger;
use App\Support\Orders\OrderNotifications;
use App\Support\Permissions\PermissionCatalogue;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Roles: named bundles of permissions that are given to people (PRM-03). Only the mother admin edits them.
 * A person cannot have a single permission taken away from a role they hold (PRM-04): they are given a different
 * role instead. The empty "section roles" are managed with the person's section access, not here.
 */
class RoleController extends Controller
{
    public function index(): Response
    {
        $this->motherOnly();
        PermissionCatalogue::ensure();

        $roles = Role::query()->with('permissions')->withCount('users')->orderBy('name')->get()
            ->reject(fn (Role $role): bool => PermissionCatalogue::isSectionRole($role->name))
            ->values()
            ->map(fn (Role $role): array => [
                'id' => $role->id,
                'name' => $role->name,
                'permissions' => $role->permissions->pluck('name')->sort()->values()->all(),
                'people' => $role->users_count,
            ]);

        return Inertia::render('Admin/Roles/Index', [
            'roles' => $roles,
            'sectionOptions' => AdminSections::grantableOptions(),
            'scopedOptions' => AdminPermissions::scoped(),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $this->motherOnly();
        $data = $this->validated($request);

        // Nobody holds a new role yet, so it needs no reason and tells no one; it is still written down.
        DB::connection('admin')->transaction(function () use ($data): void {
            $role = Role::query()->create(['name' => $data['name'], 'guard_name' => PermissionCatalogue::GUARD]);
            $role->syncPermissions($data['permissions']);

            app(AuditLogger::class)->record($role, 'created', [], ['name' => $data['name'], 'permissions' => collect($data['permissions'])->sort()->values()->all(), 'created_by' => $this->actorName()]);
        });

        return back()->with('success', 'Role created.');
    }

    public function update(Request $request, Role $role): RedirectResponse
    {
        $this->motherOnly();
        abort_if(PermissionCatalogue::isSectionRole($role->name), 404);
        $data = $this->validated($request, $role);

        $before = ['name' => $role->name, 'permissions' => $this->permissionsOf($role)];
        $after = ['name' => $data['name'], 'permissions' => collect($data['permissions'])->sort()->values()->all()];

        if ($before === $after) {
            return back()->with('success', 'Nothing was changed.');
        }

        // One edit can change what many people may do, so it needs a written reason, like a change to one person (PRM-09).
        $reason = trim((string) ($data['reason'] ?? ''));

        if ($reason === '') {
            return back()->withErrors(['reason' => 'Write why you are changing this role.'])->withInput();
        }

        $holders = $role->users()->get();

        DB::connection('admin')->transaction(function () use ($role, $data, $before, $after, $reason): void {
            $role->update(['name' => $data['name']]);
            $role->syncPermissions($data['permissions']);

            app(AuditLogger::class)->record($role, 'updated', $before, $after + ['changed_by' => $this->actorName()], $reason);
        });

        $this->tell($holders, "{$this->actorName()} changed the role \"{$after['name']}\", which you hold. Reason: {$reason}");

        return back()->with('success', 'Role saved. Everyone who holds it has the new permissions.');
    }

    public function destroy(Request $request, Role $role): RedirectResponse
    {
        $this->motherOnly();
        abort_if(PermissionCatalogue::isSectionRole($role->name), 404);

        $reason = $request->validate(['reason' => ['required', 'string', 'max:500']], ['reason.required' => 'Write why you are deleting this role.'])['reason'];
        $holders = $role->users()->get();
        $name = $role->name;

        DB::connection('admin')->transaction(function () use ($role, $reason): void {
            app(AuditLogger::class)->record($role, 'deleted', ['name' => $role->name, 'permissions' => $this->permissionsOf($role)], ['deleted_by' => $this->actorName()], $reason);

            $role->delete();
        });

        $this->tell($holders, "{$this->actorName()} deleted the role \"{$name}\", which you held. Reason: {$reason}");

        return back()->with('success', 'Role deleted. People who held it keep only their other roles and extra permissions.');
    }

    /**
     * @return array{name: string, permissions: array<int, string>, reason: string|null}
     */
    private function validated(Request $request, ?Role $role = null): array
    {
        $data = $request->validate([
            'name' => [
                'required', 'string', 'max:80',
                Rule::unique('admin.roles', 'name')->where('guard_name', PermissionCatalogue::GUARD)->ignore($role?->id),
                Rule::notIn(array_values(PermissionCatalogue::sectionRoleNames())),
            ],
            'permissions' => ['sometimes', 'array'],
            'permissions.*' => ['string', Rule::in(AdminPermissions::grantableKeys())],
            'reason' => ['nullable', 'string', 'max:500'],
        ]);

        return ['name' => trim($data['name']), 'permissions' => array_values(array_unique($data['permissions'] ?? [])), 'reason' => $data['reason'] ?? null];
    }

    /** @return array<int, string> */
    private function permissionsOf(Role $role): array
    {
        return $role->permissions()->pluck('name')->sort()->values()->all();
    }

    /** Everyone who holds the role is told their access changed, once it is saved. */
    private function tell(Collection $holders, string $line): void
    {
        $holders->each(fn (Admin $admin) => app(OrderNotifications::class)->toStaff($admin, 'Your access was changed', 'Your access changed', [$line], 'Open', url('/admin')));
    }

    private function actorName(): string
    {
        return (string) Auth::guard('admin')->user()?->name;
    }

    private function motherOnly(): void
    {
        abort_unless(Auth::guard('admin')->user()?->isMotherAdmin(), 403);
    }
}
