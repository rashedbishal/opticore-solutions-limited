<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Admin;
use App\Models\AiKnowledge;
use App\Models\AiReply;
use App\Support\AgencySettings;
use App\Support\Ai\AiSwitch;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * The assistant's knowledge, switch and replies. Gated by `ai-assistant`;
 * approving knowledge and switching it on need a Super Admin.
 */
class AiAssistantController extends Controller
{
    public function index(Request $request): Response
    {
        return Inertia::render('Admin/AiAssistant/Index', [
            'enabled' => AiSwitch::on(),
            'translation' => AiSwitch::translationOn(),
            'explanations' => AiSwitch::explanationsOn(),
            'cap' => AgencySettings::int('ai.monthly_reply_cap'),
            'handover' => implode(', ', AiSwitch::handoverWords()),
            'used' => AiReply::query()->where('created_at', '>=', now()->startOfMonth())->count(),
            'has_key' => filled(config('services.gemini.key')),
            'is_super' => $this->isSuper($request->user('admin')),
            'knowledge' => AiKnowledge::query()->orderBy('title')->get()->map(fn (AiKnowledge $k): array => [
                'id' => $k->id,
                'title' => $k->title,
                'body' => $k->body,
                'approved' => $k->approved_at !== null,
            ])->all(),
            'replies' => AiReply::query()->latest('id')->limit(50)->get(['id', 'question', 'answer', 'failed']),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        AiKnowledge::create($this->validated($request));

        return back()->with('success', 'Saved. A Super Admin must approve it before the assistant uses it.');
    }

    public function update(Request $request, AiKnowledge $knowledge): RedirectResponse
    {
        // An edit always needs approving again.
        $knowledge->update($this->validated($request) + ['approved_at' => null, 'approved_by_name' => null]);

        return back()->with('success', 'Saved. It needs approval again.');
    }

    public function approve(Request $request, AiKnowledge $knowledge): RedirectResponse
    {
        abort_unless($this->isSuper($request->user('admin')), 403);

        $knowledge->update(['approved_at' => now(), 'approved_by_name' => $request->user('admin')->name]);

        return back();
    }

    public function destroy(AiKnowledge $knowledge): RedirectResponse
    {
        $knowledge->delete();

        return back();
    }

    public function handover(Request $request): RedirectResponse
    {
        abort_unless($this->isSuper($request->user('admin')), 403);
        $words = (string) ($request->validate(['words' => ['nullable', 'string', 'max:255']])['words'] ?? '');
        $clean = implode(',', array_unique(array_filter(array_map(fn (string $w): string => mb_strtolower(trim($w)), explode(',', $words)))));

        AgencySettings::setText('ai.handover_words', $clean);

        return back()->with('success', 'Saved.');
    }

    public function toggleExplanations(Request $request): RedirectResponse
    {
        abort_unless($this->isSuper($request->user('admin')), 403);

        AiSwitch::setExplanations((bool) $request->validate(['enabled' => ['required', 'boolean']])['enabled']);

        return back()->with('success', 'Saved.');
    }

    public function toggleTranslation(Request $request): RedirectResponse
    {
        abort_unless($this->isSuper($request->user('admin')), 403);

        AiSwitch::setTranslation((bool) $request->validate(['enabled' => ['required', 'boolean']])['enabled']);

        return back()->with('success', 'Saved.');
    }

    public function toggle(Request $request): RedirectResponse
    {
        abort_unless($this->isSuper($request->user('admin')), 403);
        $validated = $request->validate(['enabled' => ['required', 'boolean']]);

        AiSwitch::set((bool) $validated['enabled']);

        return back()->with('success', $validated['enabled'] ? 'The assistant is on.' : 'The assistant is off.');
    }

    /**
     * @return array{title: string, body: string, edited_by_name: string}
     */
    private function validated(Request $request): array
    {
        return $request->validate(['title' => ['required', 'string', 'max:160'], 'body' => ['required', 'string', 'max:5000']])
            + ['edited_by_name' => $request->user('admin')->name];
    }

    private function isSuper(Admin $admin): bool
    {
        return $admin->isMotherAdmin() || $admin->full_access;
    }
}
