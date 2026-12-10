<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\MessageTemplate;
use App\Support\Messages\Wording;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Wording of client emails. Gated by the `configuration` permission key.
 */
class MessageTemplateController extends Controller
{
    public function index(): Response
    {
        $saved = MessageTemplate::query()->get()->keyBy('key');

        return Inertia::render('Admin/Configuration/Messages', [
            'templates' => collect(Wording::DEFAULTS)->map(fn (array $default, string $key): array => [
                'key' => $key,
                'name' => $default['name'],
                'subject' => $saved[$key]->subject ?? $default['subject'],
                'headline' => $saved[$key]->headline ?? $default['headline'],
                'body' => $saved[$key]->body ?? $default['body'],
                'placeholders' => Wording::placeholders($key),
                'changed' => isset($saved[$key]),
            ])->values()->all(),
        ]);
    }

    public function update(Request $request, string $key): RedirectResponse
    {
        abort_unless(isset(Wording::DEFAULTS[$key]), 404);

        $validated = $request->validate([
            'subject' => ['required', 'string', 'max:200', 'not_regex:/[\r\n]/'],
            'headline' => ['required', 'string', 'max:150'],
            'body' => ['required', 'string', 'max:3000'],
        ]);

        // A mistyped placeholder would reach the client as it is.
        preg_match_all('/\{[^{}]*\}/', implode(' ', $validated), $used);
        $unknown = array_diff($used[0], Wording::placeholders($key));

        if ($unknown !== []) {
            throw ValidationException::withMessages(['body' => 'Not available in this email: '.implode(', ', $unknown)]);
        }

        MessageTemplate::query()->updateOrCreate(['key' => $key], $validated);

        return back()->with('success', 'Wording saved.');
    }

    public function destroy(string $key): RedirectResponse
    {
        MessageTemplate::query()->find($key)?->delete();

        return back()->with('success', 'Back to the standard wording.');
    }
}
