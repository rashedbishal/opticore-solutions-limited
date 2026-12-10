<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Admin;
use App\Models\Category;
use App\Models\ClosureRule;
use App\Models\Project;
use App\Support\Projects\Closure;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Closing and reopening projects, and the checklists (Super Admin). Gated by
 * the `projects` permission key.
 */
class ProjectClosureController extends Controller
{
    public function __construct(private readonly Closure $closure) {}

    public function close(Request $request, Project $project): RedirectResponse
    {
        $validated = $request->validate(['ticked' => ['present', 'array'], 'ticked.*' => ['string', 'max:200']]);

        $this->closure->close($project, $validated['ticked'], $request->user('admin'));

        return back()->with('success', 'Project closed.');
    }

    public function reopen(Request $request, Project $project): RedirectResponse
    {
        $validated = $request->validate(['reason' => ['required', 'string', 'max:500']]);

        $this->closure->reopen($project, $validated['reason'], $request->user('admin'));

        return back()->with('success', 'Project reopened.');
    }

    public function rules(Request $request): Response
    {
        $this->superAdmin($request);
        $rules = ClosureRule::query()->get()->keyBy(fn (ClosureRule $r): int => (int) $r->category_id);
        $row = fn (?int $id, string $name): array => [
            'category_id' => $id,
            'name' => $name,
            'items' => implode("\n", $rules->get((int) $id)->items ?? ($id === null ? Closure::STANDARD_ITEMS : [])),
            'authority' => $rules->get((int) $id)->authority ?? 'accounts',
            'own' => $rules->has((int) $id),
        ];

        return Inertia::render('Admin/Project/ClosureRules', [
            'rules' => [$row(null, 'Every other kind of project'), ...Category::query()->orderBy('label')->get()->map(fn (Category $c): array => $row((int) $c->id, (string) $c->label))->all()],
            'authorities' => Closure::AUTHORITIES,
        ]);
    }

    /**
     * An empty list removes the rule, so that kind falls back to the general one.
     */
    public function saveRule(Request $request): RedirectResponse
    {
        $this->superAdmin($request);
        $validated = $request->validate([
            'category_id' => ['nullable', 'integer', 'exists:categories,id'],
            'items' => ['nullable', 'string', 'max:4000'],
            'authority' => ['required', 'in:'.implode(',', array_keys(Closure::AUTHORITIES))],
        ]);

        $items = array_values(array_unique(array_filter(array_map('trim', explode("\n", (string) ($validated['items'] ?? ''))))));
        $existing = ClosureRule::query()->where('category_id', $validated['category_id'] ?? null)->first();

        if ($items === []) {
            $existing?->delete();
        } else {
            ($existing ?? new ClosureRule(['category_id' => $validated['category_id'] ?? null]))->fill(['items' => $items, 'authority' => $validated['authority']])->save();
        }

        return back()->with('success', 'Checklist saved.');
    }

    private function superAdmin(Request $request): void
    {
        /** @var Admin $admin */
        $admin = $request->user('admin');
        abort_unless($admin->is_super_admin || $admin->full_access, 403);
    }
}
