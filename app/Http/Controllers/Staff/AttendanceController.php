<?php

namespace App\Http\Controllers\Staff;

use App\Http\Controllers\Controller;
use App\Models\Employee;
use App\Support\Attendance\AttendanceClock;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

/**
 * "End work" for the signed-in employee (ATT-01): asks for the password, ends
 * the working day, and signs them out.
 */
class AttendanceController extends Controller
{
    public function end(Request $request, AttendanceClock $clock): RedirectResponse
    {
        $admin = $request->user('admin');
        $request->validate(['password' => ['required', 'string']]);

        if (! Hash::check($request->string('password')->toString(), $admin->password)) {
            throw ValidationException::withMessages(['password' => 'That password is not right.']);
        }

        $employee = Employee::query()->where('admin_id', $admin->getKey())->firstOrFail();
        $record = $clock->open($employee);

        if ($record === null) {
            return back()->with('error', 'No working day is running.');
        }

        $clock->end($record, 'employee');

        Auth::guard('admin')->logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect()->route('staff.login')->with('success', 'Your working day has ended. See you tomorrow.');
    }
}
