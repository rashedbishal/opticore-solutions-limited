<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Support\Clients\DataDeletion;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Clients' requests to have their personal data removed. Gated by `clients`;
 * deciding is for Super Admins.
 */
class DataDeletionController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('Admin/Client/DeletionRequests', [
            'requests' => DB::table('data_deletion_requests')->join('users', 'users.id', '=', 'data_deletion_requests.user_id')
                ->orderByRaw("status = 'pending' desc")->latest('data_deletion_requests.id')->limit(100)
                ->get(['data_deletion_requests.id', 'users.name', 'users.email', 'data_deletion_requests.reason', 'data_deletion_requests.status', 'data_deletion_requests.decided_by_name', 'data_deletion_requests.decision_note', 'data_deletion_requests.created_at'])
                ->map(fn ($r): array => ['id' => $r->id, 'name' => $r->name, 'email' => $r->email, 'reason' => $r->reason, 'status' => $r->status, 'by' => $r->decided_by_name, 'note' => $r->decision_note, 'on' => substr((string) $r->created_at, 0, 10)])->all(),
        ]);
    }

    public function anonymise(Request $request, int $id, DataDeletion $deletion): RedirectResponse
    {
        $deletion->anonymise($id, $request->user('admin'));

        return back()->with('success', 'Done. Their personal details are removed; orders and invoices are kept.');
    }

    public function refuse(Request $request, int $id, DataDeletion $deletion): RedirectResponse
    {
        $deletion->refuse($id, $request->validate(['note' => ['required', 'string', 'max:500']])['note'], $request->user('admin'));

        return back()->with('success', 'Refused.');
    }
}
