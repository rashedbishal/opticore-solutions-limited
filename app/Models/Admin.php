<?php

namespace App\Models;

use App\Leads\Enums\LeadRole;
use App\Leads\Models\AdminNotification;
use App\Support\AdminPermissions;
use App\Support\AdminSections;
use App\Support\Permissions\PermissionCatalogue;
use App\Support\Security\Sessions;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\Relations\MorphMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Carbon;
use Laravel\Sanctum\HasApiTokens;
use NotificationChannels\WebPush\HasPushSubscriptions;
use Spatie\Permission\Traits\HasRoles;

/**
 * @property array<int, string> $module_permissions Every permission this person holds, through a role or given directly (see AdminPermissions).
 * @property array<int, string> $section_roles Sections this person was let into (their empty section roles; see AdminSections).
 * @property LeadRole|null $lead_role Lead Management role chosen by the mother admin.
 * @property bool $email_digest
 * @property Carbon|null $locked_at
 * @property string|null $suspension_reason
 * @property bool $must_change_password The first password was chosen by HR: replace it at the first sign-in.
 * @property bool $emergency_suspended An emergency suspension (mother admin) that only the mother admin lifts.
 * @property Carbon|null $disabled_at Set when the account is switched off (for example, the employee left).
 * @property bool $is_whatsapp_backup_receiver Rings for calls the lead's own person can't take.
 * @property Carbon|null $softphone_last_seen_at Last check-in from an open call box.
 */
class Admin extends Authenticatable
{
    use HasApiTokens, HasFactory, HasPushSubscriptions, HasRoles, Notifiable;

    /** The permission package keeps CMS roles and permissions under this guard. */
    protected string $guard_name = 'admin';

    /** @var array<int, string>|null permissions to store once the record has an id */
    private ?array $pendingPermissions = null;

    /** @var array<int, string>|null section keys to store once the record has an id */
    private ?array $pendingSections = null;

    /** @var array<int, string>|null */
    private ?array $effectiveNames = null;

    /**
     * The connection name for the model.
     *
     * @var string|null
     */
    protected $connection = 'admin';

    /**
     * The attributes that are mass assignable.
     *
     * @var array<int, string>
     */
    protected $fillable = [
        'name',
        'email',
        'password',
        'full_access',
        'module_permissions',
        'section_roles',
        'lead_role',
        'is_whatsapp_backup_receiver',
    ];

    /**
     * The attributes that should be hidden for serialization.
     *
     * @var array<int, string>
     */
    protected $hidden = [
        'password',
        'roles', 'remember_token', 'two_factor_secret', 'two_factor_recovery', 'two_factor_last_step', 'screen_pin',
    ];

    protected static function booted(): void
    {
        // `module_permissions` and `section_roles` are not columns any more: writing them stores permissions and
        // section roles in the roles package (PRM-12). They are applied once the record exists.
        static::saved(function (self $admin): void {
            $admin->applyPendingAccess();
        });

        // A changed password signs out the staff API too: its tokens never expire. The calling app's
        // tokens carry their own narrow ability and are paired separately, so they stay.
        static::updated(function (self $admin): void {
            if ($admin->wasChanged('password')) {
                $admin->tokens()->get()->filter(fn ($token): bool => $token->can('*'))->each->delete();

                // Everyone else is signed out by the changed security stamp. The mother admin is exempt from it, so a
                // changed password (say, after a suspected leak) must end her other sign-ins itself, and keep this one.
                if ($admin->isMotherAdmin()) {
                    $here = request()->hasSession() && auth('admin')->id() === $admin->getKey() ? (string) request()->session()->get(Sessions::KEY) : null;
                    Sessions::endOthers($admin, $here);
                }
            }
        });
    }

    /** Whatever is assigned to `module_permissions` becomes this person's own (direct) permissions. */
    public function setModulePermissionsAttribute(mixed $value): void
    {
        $this->pendingPermissions = array_values(array_unique(array_filter((array) ($value ?? []), 'is_string')));
    }

    /** Whatever is assigned to `section_roles` becomes the matching empty section roles. */
    public function setSectionRolesAttribute(mixed $value): void
    {
        $this->pendingSections = array_values(array_unique(array_filter((array) ($value ?? []), 'is_string')));
    }

    /**
     * Every permission this person holds (through roles and given directly), module keys and scoped ones.
     *
     * @return array<int, string>
     */
    public function getModulePermissionsAttribute(): array
    {
        return $this->effectivePermissionNames();
    }

    /**
     * The sections this person was let into by a section role.
     *
     * @return array<int, string>
     */
    public function getSectionRolesAttribute(): array
    {
        if (! $this->exists) {
            return $this->pendingSections ?? [];
        }

        $held = $this->roles->pluck('name')->all();

        return array_values(array_filter(
            AdminSections::keys(),
            fn (string $key): bool => in_array(PermissionCatalogue::sectionRoleName($key), $held, true),
        ));
    }

    /** @return array<int, string> */
    public function effectivePermissionNames(): array
    {
        if (! $this->exists) {
            return $this->pendingPermissions ?? [];
        }

        return $this->effectiveNames ??= $this->getAllPermissions()->pluck('name')->sort()->values()->all();
    }

    private function applyPendingAccess(): void
    {
        if ($this->pendingPermissions === null && $this->pendingSections === null) {
            return;
        }

        PermissionCatalogue::ensure();

        if ($this->pendingPermissions !== null) {
            foreach ($this->pendingPermissions as $name) {
                Permission::findOrCreate($name, PermissionCatalogue::GUARD);
            }

            $this->syncPermissions($this->pendingPermissions);
            $this->pendingPermissions = null;
        }

        if ($this->pendingSections !== null) {
            $custom = $this->roles->pluck('name')
                ->reject(fn (string $name): bool => PermissionCatalogue::isSectionRole($name))
                ->all();
            $sections = array_map(
                fn (string $key): string => PermissionCatalogue::sectionRoleName($key),
                array_filter($this->pendingSections, fn (string $key): bool => AdminSections::isValidKey($key)),
            );
            $this->syncRoles(array_merge($custom, $sections));
            $this->pendingSections = null;
        }

        $this->effectiveNames = null;
        $this->unsetRelation('roles')->unsetRelation('permissions');
    }

    /**
     * Permissions given to this person directly (not through a role): the "extras" on top of their roles.
     *
     * @return array<int, string>
     */
    public function directPermissionNames(): array
    {
        return $this->exists ? $this->getDirectPermissions()->pluck('name')->sort()->values()->all() : ($this->pendingPermissions ?? []);
    }

    /**
     * The named roles this person holds (the empty section roles are not counted).
     *
     * @return array<int, string>
     */
    public function customRoleNames(): array
    {
        return $this->exists
            ? $this->roles->pluck('name')->reject(fn (string $n): bool => PermissionCatalogue::isSectionRole($n))->sort()->values()->all()
            : [];
    }

    /**
     * Replaces the named roles this person holds, keeping their section access as it is.
     *
     * @param  array<int, string>  $names
     */
    public function setCustomRoles(array $names): void
    {
        PermissionCatalogue::ensure();
        $sections = $this->roles->pluck('name')->filter(fn (string $n): bool => PermissionCatalogue::isSectionRole($n))->all();
        $this->syncRoles(array_merge($sections, array_values(array_unique($names))));
        $this->effectiveNames = null;
        $this->unsetRelation('roles')->unsetRelation('permissions');
    }

    /**
     * How far a scoped permission reaches for this person (PRM-05): `all`, `team` or null (none). The mother
     * admin and full-access admins reach everyone.
     */
    public function scopeFor(string $base): ?string
    {
        if ($this->is_super_admin || $this->full_access) {
            return 'all';
        }

        $held = $this->effectivePermissionNames();

        return in_array($base.'.all', $held, true) ? 'all' : (in_array($base.'.team', $held, true) ? 'team' : null);
    }

    /**
     * The frontend reads `permissions` (the names this person holds), not the relation the roles package keeps.
     *
     * @return array<string, mixed>
     */
    public function toArray(): array
    {
        $array = parent::toArray();
        $array['permissions'] = $this->effectivePermissionNames();
        unset($array['module_permissions']);

        return $array;
    }

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'is_super_admin' => 'boolean',
            'full_access' => 'boolean',
            'home_layout' => 'array',
            'lead_role' => LeadRole::class,
            'is_whatsapp_backup_receiver' => 'boolean',
            'disabled_at' => 'datetime',
            'softphone_last_seen_at' => 'datetime',
        ];
    }

    /**
     * Determine whether this admin is the single, immutable "mother admin"
     * account that always has full access and can manage other admins.
     */
    public function isMotherAdmin(): bool
    {
        return $this->is_super_admin;
    }

    /**
     * Get the single, immutable "mother admin" account, used as the master
     * key for password-gated destructive actions regardless of who is
     * currently logged in.
     */
    public static function motherAdmin(): ?self
    {
        return static::where('is_super_admin', true)->first();
    }

    /**
     * Determine whether this admin can access the CMS section identified
     * by the given permission key. Dashboard is intentionally not gated
     * here — callers treat it as always-allowed.
     */
    /**
     * Whether this admin holds the role for the given CMS section
     * (see AdminSections for how roles are derived).
     */
    /**
     * The HR record of this staff account. The mother admin and Super Admins have none.
     *
     * @return HasOne<Employee, $this>
     */
    public function employee(): HasOne
    {
        return $this->hasOne(Employee::class);
    }

    public function canAccessSection(string $sectionKey): bool
    {
        return in_array($sectionKey, AdminSections::rolesFor($this), true);
    }

    public function canAccess(string $key): bool
    {
        if ($this->is_super_admin || $this->full_access) {
            return true;
        }

        return in_array($key, $this->effectivePermissionNames(), true);
    }

    /**
     * True only for a regular admin whose sole granted permission is
     * 'meal-management' — used to keep such admins off the dashboard
     * entirely and land them straight in the meal-management section
     * instead. Never true for the mother admin or a full_access admin,
     * since both can already reach every section including the dashboard.
     */
    public function isMealManagementOnly(): bool
    {
        if ($this->is_super_admin || $this->full_access || $this->lead_role !== null) {
            return false;
        }

        $permissions = array_values(array_intersect($this->effectivePermissionNames(), AdminPermissions::keys()));

        return count($permissions) === 1 && $permissions[0] === 'meal-management';
    }

    /**
     * A fingerprint of this admin's authentication-relevant state (password,
     * role, and permissions). Sessions store this value at login and compare
     * it on every request — a mismatch means someone changed the account
     * since the session started, so the session is invalidated.
     */
    public function securityStamp(): string
    {
        $parts = [
            $this->password,
            $this->is_super_admin ? '1' : '0',
            $this->full_access ? '1' : '0',
            json_encode($this->effectivePermissionNames()),
        ];

        // Same pattern for custom roles: only present once someone holds one.
        $custom = $this->exists ? $this->roles->pluck('name')->reject(fn (string $n): bool => PermissionCatalogue::isSectionRole($n))->sort()->values()->all() : [];

        if ($custom !== []) {
            $parts[] = 'roles:'.json_encode($custom);
        }

        // Appended only when set, so admins without a lead role keep the
        // exact stamp they had before lead roles existed (no mass logout).
        if ($this->lead_role !== null) {
            $parts[] = 'lead:'.$this->lead_role->value;
        }

        // Same pattern for section roles: only present once granted.
        if (! empty($this->section_roles)) {
            $parts[] = 'sections:'.json_encode($this->section_roles);
        }

        return hash('sha256', implode('|', $parts));
    }

    /**
     * The admin's effective Lead Management role. The mother admin is always
     * a Manager; everyone else has exactly the role the mother admin gave
     * them. `full_access` deliberately grants nothing here.
     */
    public function leadRole(): ?LeadRole
    {
        return $this->isMotherAdmin() ? LeadRole::Manager : $this->lead_role;
    }

    public function canUseLeads(): bool
    {
        return $this->leadRole() !== null;
    }

    public function isLeadManager(): bool
    {
        return $this->leadRole() === LeadRole::Manager;
    }

    public function isLeadAgent(): bool
    {
        return $this->leadRole() === LeadRole::Agent;
    }

    /**
     * Lead alerts live in the main database (see AdminNotification), not on
     * this model's `admin` connection.
     *
     * @return MorphMany<AdminNotification, $this>
     */
    public function notifications(): MorphMany
    {
        return $this->morphMany(AdminNotification::class, 'notifiable')->latest();
    }
}
