<?php

namespace App\Http\Controllers;

use App\Models\Admin;
use App\Support\StaffApp\StaffAppDevice;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

/**
 * The phones of the staff app. The app calls these from inside the signed-in
 * website page (so with the person's own session) right after sign-in, and
 * again when they sign out.
 */
class StaffAppDeviceController extends Controller
{
    /** The phone starts getting this person's alerts. A phone used by someone else before is handed over. */
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'token' => ['required', 'string', 'max:1024'],
            'platform' => ['required', 'in:android,ios'],
            'device_name' => ['nullable', 'string', 'max:100'],
        ]);

        /** @var Admin $admin */
        $admin = Auth::guard('admin')->user();

        StaffAppDevice::query()->updateOrCreate(
            ['token' => $data['token']],
            [
                'admin_id' => $admin->getKey(),
                'platform' => $data['platform'],
                'device_name' => $data['device_name'] ?? null,
                'last_seen_at' => now(),
            ],
        );

        return response()->json(['ok' => true]);
    }

    /**
     * The phone stops getting alerts, whoever was signed in (the person has
     * just signed out, so there is no session to check; the token itself,
     * known only to that phone, is the proof).
     */
    public function forget(Request $request): JsonResponse
    {
        $data = $request->validate(['token' => ['required', 'string', 'max:1024']]);

        StaffAppDevice::query()->where('token', $data['token'])->delete();

        return response()->json(['ok' => true]);
    }
}
