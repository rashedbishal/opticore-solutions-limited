<?php

use App\Models\Admin;
use App\Models\Department;
use App\Models\Designation;
use App\Models\EmploymentType;
use App\Models\User;
use App\Support\Staff\OrgStructure;
use Illuminate\Support\Facades\RateLimiter;
use Inertia\Testing\AssertableInertia as Assert;

function signedInAs($test, Admin $admin)
{
    $test->flushSession();

    return $test->actingAs($admin, 'admin');
}

beforeEach(function () {
    $org = app(OrgStructure::class);
    $this->video = Department::create(['name' => 'Video']);
    $title = Designation::create(['name' => 'Editor']);
    $type = EmploymentType::where('name', 'Full-time')->firstOrFail();
    $profile = fn (string $code, string $name) => ['employee_code' => $code, 'full_name' => $name, 'department_id' => $this->video->id, 'designation_id' => $title->id, 'employment_type_id' => $type->id, 'joined_on' => '2026-01-05'];

    $this->boss = $org->hire('boss@opticore.test', 'Secret-Pass1!x', $profile('OPT-1', 'Karim Boss'));
    $this->nila = $org->hire('nila@opticore.test', 'Secret-Pass1!x', $profile('OPT-2', 'Nila Das') + ['nid' => '1234567890123', 'phone' => '01711111111']);
    $org->setManager($this->nila, $this->boss);
    $org->assignTeamLeader($this->video, $this->boss);
});

describe('signing in', function () {
    it('shows the portal sign-in page to guests', function () {
        $this->get(route('staff.login'))->assertOk()->assertInertia(fn (Assert $p) => $p->component('Staff/Login'));
    });

    it('signs an employee in with their company email and sends them to the portal', function () {
        $this->post(route('staff.login'), ['email' => 'nila@opticore.test', 'password' => 'Secret-Pass1!x'])->assertRedirect(route('staff.home'));

        $this->assertAuthenticatedAs($this->nila->account, 'admin');
    });

    it('refuses a wrong password', function () {
        $this->post(route('staff.login'), ['email' => 'nila@opticore.test', 'password' => 'nope'])->assertSessionHasErrors('email');

        $this->assertGuest('admin');
    });

    it('is slowed down after repeated wrong passwords', function () {
        RateLimiter::clear('x');

        foreach (range(1, 3) as $_) {
            $this->post(route('staff.login'), ['email' => 'nila@opticore.test', 'password' => 'nope']);
        }

        $this->post(route('staff.login'), ['email' => 'nila@opticore.test', 'password' => 'Secret-Pass1!x'])->assertStatus(429);
    });

    it('sends a signed-in employee who opens the sign-in page straight to the portal', function () {
        signedInAs($this, $this->nila->account)->get(route('staff.login'))->assertRedirect(route('staff.home'));
    });

    it('signs out and returns to the portal sign-in page', function () {
        signedInAs($this, $this->nila->account)->post(route('staff.logout'))->assertRedirect(route('staff.login'));

        $this->assertGuest('admin');
    });

    it('keeps the portal away from guests', function () {
        $this->get(route('staff.home'))->assertRedirect(route('staff.login'));
        $this->get(route('staff.profile'))->assertRedirect(route('staff.login'));
        $this->put(route('staff.profile.update'), ['phone' => '1'])->assertRedirect(route('staff.login'));
    });

    it('does not let a client account into the portal', function () {
        $client = User::factory()->create();

        $this->actingAs($client, 'web')->get(route('staff.home'))->assertRedirect(route('staff.login'));
    });
});

describe('the home page', function () {
    it('shows the employee their own job, manager and team', function () {
        signedInAs($this, $this->nila->account)->get(route('staff.home'))
            ->assertInertia(fn (Assert $p) => $p
                ->component('Staff/Home')
                ->where('employee.name', 'Nila Das')
                ->where('employee.department', 'Video')
                ->where('employee.manager', 'Karim Boss')
                ->where('employee.is_team_leader', false)
                ->where('employee.team', [])
                ->where('links.cms', false));
    });

    it('shows a Team Leader their team', function () {
        signedInAs($this, $this->boss->account)->get(route('staff.home'))
            ->assertInertia(fn (Assert $p) => $p->where('employee.is_team_leader', true)->where('employee.team.0.name', 'Nila Das'));
    });

    it('links to the admin panel and lunch only when the employee has that access', function () {
        $this->nila->account->update(['module_permissions' => ['blogs', 'meal-management']]);

        signedInAs($this, $this->nila->account->refresh())->get(route('staff.home'))
            ->assertInertia(fn (Assert $p) => $p->where('links.cms', true)->where('links.meals', true));
    });

    it('sends the mother admin and Super Admins, who have no employee record, to the admin panel', function () {
        $mother = Admin::factory()->create();

        signedInAs($this, $mother)->get(route('staff.home'))->assertRedirect(route('admin.home'));
        signedInAs($this, Admin::factory()->fullAccess()->create())->get(route('staff.profile'))->assertRedirect(route('admin.home'));
    });
});

describe('the profile', function () {
    it('shows the employee their own details with only the last digits of the NID', function () {
        $response = signedInAs($this, $this->nila->account)->get(route('staff.profile'));

        $response->assertInertia(fn (Assert $p) => $p
            ->component('Staff/Profile')
            ->where('profile.name', 'Nila Das')
            ->where('profile.nid_hint', '••••0123')
            ->where('profile.phone', '01711111111'));

        expect(json_encode($response->original->getData()))->not->toContain('1234567890123');
    });

    it('lets an employee change their own contact and emergency details', function () {
        signedInAs($this, $this->nila->account)->put(route('staff.profile.update'), [
            'phone' => '01822222222', 'personal_email' => 'nila.home@example.com', 'present_address' => 'Mirpur, Dhaka',
            'emergency_contact_name' => 'Rina Das', 'emergency_contact_phone' => '01933333333',
        ])->assertSessionHas('success');

        $fresh = $this->nila->refresh();

        expect($fresh->phone)->toBe('01822222222')
            ->and($fresh->personal_email)->toBe('nila.home@example.com')
            ->and($fresh->emergency_contact_name)->toBe('Rina Das');
    });

    it('ignores attempts to change name, NID, job, department, manager or ID', function () {
        signedInAs($this, $this->nila->account)->put(route('staff.profile.update'), [
            'phone' => '01822222222', 'full_name' => 'Hacker', 'nid' => '000', 'employee_code' => 'OPT-99',
            'department_id' => 999, 'designation_id' => 999, 'reports_to_employee_id' => null, 'admin_id' => $this->boss->admin_id,
        ])->assertSessionHas('success');

        $fresh = $this->nila->refresh();

        expect($fresh->full_name)->toBe('Nila Das')
            ->and($fresh->nid)->toBe('1234567890123')
            ->and($fresh->employee_code)->toBe('OPT-2')
            ->and($fresh->reports_to_employee_id)->toBe($this->boss->id)
            ->and($fresh->admin_id)->toBe($this->nila->account->id);
    });

    it('refuses a badly formed email', function () {
        signedInAs($this, $this->nila->account)->put(route('staff.profile.update'), ['personal_email' => 'not-an-email'])->assertSessionHasErrors('personal_email');
    });

    it('only ever touches the signed-in person\'s own record', function () {
        signedInAs($this, $this->nila->account)->put(route('staff.profile.update'), ['phone' => '01800000000']);

        expect($this->nila->refresh()->phone)->toBe('01800000000')
            ->and($this->boss->refresh()->phone)->toBeNull();
    });
});

describe('the admin panel for employees', function () {
    it('sends an employee with no admin access from the panel to the portal', function () {
        signedInAs($this, $this->nila->account)->get(route('admin.home'))->assertRedirect(route('staff.home'));
    });

    it('still shows the panel to an employee who has admin access', function () {
        $this->nila->account->update(['module_permissions' => ['blogs']]);

        signedInAs($this, $this->nila->account->refresh())->get(route('admin.home'))->assertOk()->assertInertia(fn (Assert $p) => $p->component('Admin/Home'));
    });
});
