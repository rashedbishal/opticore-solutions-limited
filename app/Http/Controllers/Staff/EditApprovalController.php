<?php

namespace App\Http\Controllers\Staff;

use App\Http\Controllers\Controller;
use App\Models\Admin;
use App\Models\EditPermission;
use App\Support\Orders\OrderNotifications;
use App\Support\PageNumber;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Super Admins decide each other's requests to change sensitive records.
 */
class EditApprovalController extends Controller
{
    private const PER_PAGE = 25;

    public function index(Request $request): Response
    {
        $admin = $this->superAdmin($request);

        $open = fn () => EditPermission::query()->whereIn('status', ['pending', 'approved']);
        $pages = PageNumber::of($request, $open()->count(), self::PER_PAGE);

        return Inertia::render('Security/EditApprovals', [
            'pages' => $pages,
            // what still needs a decision comes first, the longest waiting at the top
            'requests' => $open()->orderByRaw("case when status = 'pending' then 0 else 1 end")->oldest()->orderBy('id')->forPage($pages['page'], self::PER_PAGE)->get()->map(fn (EditPermission $p): array => [
                'id' => $p->id,
                'summary' => $p->summary,
                'url' => $p->url,
                'status' => $p->status,
                'mine' => $p->requester_admin_id === $admin->getKey(),
                'since' => $p->created_at->timezone('Asia/Dhaka')->format('d M H:i'),
            ])->all(),
        ]);
    }

    public function decide(Request $request, EditPermission $permission, OrderNotifications $notifications): RedirectResponse
    {
        $admin = $this->superAdmin($request);
        $approve = (bool) $request->validate(['approve' => ['required', 'boolean']])['approve'];

        // Nobody approves their own request.
        abort_if($permission->requester_admin_id === $admin->getKey() || $permission->status !== 'pending', 403);

        $permission->update(['status' => $approve ? 'approved' : 'refused', 'decided_by_name' => $admin->name]);

        $requester = Admin::find($permission->requester_admin_id);

        if ($requester !== null) {
            $notifications->toStaff($requester, $approve ? 'Your change was approved' : 'Your change was refused', $approve ? 'You can do it now' : 'It was refused', [$permission->summary], 'Open', $permission->url ?? url('/admin'));
        }

        return back()->with('success', $approve ? 'Approved.' : 'Refused.');
    }

    private function superAdmin(Request $request): Admin
    {
        /** @var Admin $admin */
        $admin = $request->user('admin');
        abort_unless($admin->is_super_admin || $admin->full_access, 403);

        return $admin;
    }
}
