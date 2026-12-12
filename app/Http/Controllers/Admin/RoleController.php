<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Role;
use App\Support\AdminPermissions;
use App\Support\AdminSections;
use App\Support\Permissions\PermissionCatalogue;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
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

        $role = Role::create(['name' => $data['name'], 'guard_name' => PermissionCatalogue::GUARD]);
        $role->syncPermissions($data['permissions']);

        return back()->with('success', 'Role created.');
    }

    public function update(Request $request, Role $role): RedirectResponse
    {
        $this->motherOnly();
        abort_if(PermissionCatalogue::isSectionRole($role->name), 404);
        $data = $this->validated($request, $role);

        $role->update(['name' => $data['name']]);
        $role->syncPermissions($data['permissions']);

        return back()->with('success', 'Role saved. Everyone who holds it has the new permissions.');
    }

    public function destroy(Role $role): RedirectResponse
    {
        $this->motherOnly();
        abort_if(PermissionCatalogue::isSectionRole($role->name), 404);

        $role->delete();

        return back()->with('success', 'Role deleted. People who held it keep only their other roles and extra permissions.');
    }

    /**
     * @return array{name: string, permissions: array<int, string>}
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
        ]);

        return ['name' => trim($data['name']), 'permissions' => array_values(array_unique($data['permissions'] ?? []))];
    }

    private function motherOnly(): void
    {
        abort_unless(Auth::guard('admin')->user()?->isMotherAdmin(), 403);
    }
}
