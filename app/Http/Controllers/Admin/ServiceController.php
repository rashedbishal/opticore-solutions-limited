<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreServiceRequest;
use App\Http\Requests\UpdateServiceRequest;
use App\Jobs\ConvertPortfolioMedia;
use App\Models\Admin;
use App\Models\Category;
use App\Models\PortfolioSubCategory;
use App\Models\Service;
use App\Models\ServiceField;
use App\Models\ServiceFormVersion;
use App\Models\ServicePreview;
use App\Support\ConcurrentEdit;
use App\Support\Media\PortfolioMediaConverter;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;
use InvalidArgumentException;

/**
 * Staff screens for the orderable service catalogue (Tier 0 CAT-01, CAT-05:
 * staff with the `services` permission edit directly). Access is by the
 * `services` permission key from the route name.
 */
class ServiceController extends Controller
{
    public function index(Request $request): Response
    {
        $search = trim((string) $request->query('search', ''));
        $like = '%'.addcslashes($search, '\\%_').'%';

        return Inertia::render('Admin/Service/Index', [
            'search' => $search,
            'categories' => $this->categories(),
            'subCategories' => $this->subCategories(),
            'services' => Service::query()
                ->with('category:id,label', 'subCategory:id,name')
                ->withCount('fields')
                ->withMax('formVersions as published_version', 'version')
                // the search box: service name, category, sub category or price
                ->when($search !== '', fn ($query) => $query->where(fn ($q) => $q
                    ->where('name', 'ilike', $like)
                    ->orWhereRaw('CAST(price AS TEXT) ilike ?', [$like])
                    ->orWhereHas('category', fn ($c) => $c->where('label', 'ilike', $like))
                    ->orWhereHas('subCategory', fn ($c) => $c->where('name', 'ilike', $like))))
                ->orderBy('category_id')
                ->orderBy('sort_order')
                ->orderBy('name')
                // a page at a time: the catalogue only ever grows
                ->paginate(25)
                ->withQueryString()
                ->through(fn (Service $service): array => [
                    'id' => $service->id,
                    'name' => $service->name,
                    'category' => $service->category?->label,
                    'sub_category' => $service->subCategory?->name,
                    'price' => $service->is_custom ? null : $service->price,
                    'is_custom' => $service->is_custom,
                    'is_active' => $service->is_active,
                    'questions' => $service->fields_count,
                    'published_version' => $service->published_version,
                ]),
        ]);
    }

    public function create(): Response
    {
        return Inertia::render('Admin/Service/Create', ['categories' => $this->categories(), 'subCategories' => $this->subCategories()]);
    }

    public function store(StoreServiceRequest $request): RedirectResponse
    {
        $service = Service::create($this->tidy($request->validated()));

        return redirect()->route('admin.services.edit', $service)->with('success', 'Service created. Add its questions, then publish the form.');
    }

    /**
     * A picture or short video shown beside a form choice (CAT-10).
     */
    public function preview(Request $request): JsonResponse
    {
        $request->validate(['file' => ['required', 'file']]);

        // any picture or video format: it is converted in the background (ConvertPortfolioMedia), and this answers at once
        $kind = PortfolioMediaConverter::kindOf($request->file('file'), 'file');
        $source = PortfolioMediaConverter::keepUpload($request->file('file'));
        $preview = ServicePreview::create(['kind' => $kind, 'status' => 'processing', 'source_path' => $source]);

        ConvertPortfolioMedia::dispatch(ConvertPortfolioMedia::PREVIEW, $preview->id, $source);

        // (files nobody uses any more go now and then)
        ServicePreview::prune();

        return response()->json($this->previewState($preview));
    }

    /** Where one upload stands (the screen asks every few seconds while it is Processing). */
    public function previewStatus(ServicePreview $preview): JsonResponse
    {
        return response()->json($this->previewState($preview));
    }

    /** @return array{id: int, status: string, kind: string, url: string|null, error: string|null} */
    private function previewState(ServicePreview $preview): array
    {
        return ['id' => $preview->id, 'status' => $preview->status, 'kind' => $preview->kind, 'url' => $preview->url(), 'error' => $preview->error];
    }

    public function estimates(Request $request, Service $service): RedirectResponse
    {
        $service->forceFill($request->validate([
            'price_from' => ['nullable', 'integer', 'min:0', 'max:100000000'],
            'price_to' => ['nullable', 'integer', 'gte:price_from', 'max:100000000'],
            'days_from' => ['nullable', 'integer', 'min:0', 'max:3650'],
            'days_to' => ['nullable', 'integer', 'gte:days_from', 'max:3650'],
        ], [], [
            'price_from' => 'price from', 'price_to' => 'price to', 'days_from' => 'days from', 'days_to' => 'days to',
        ]))->save();

        return back()->with('success', 'Estimates saved.');
    }

    public function edit(Service $service): Response
    {
        return Inertia::render('Admin/Service/Edit', [
            'categories' => $this->categories(),
            'subCategories' => $this->subCategories(),
            'service' => [
                'version' => ConcurrentEdit::version($service),
                'id' => $service->id,
                'category_id' => $service->category_id,
                'sub_category_id' => $service->sub_category_id,
                'is_custom' => $service->is_custom,
                'price' => $service->price,
                'delivery' => $service->delivery,
                'features' => $service->features ?? [],
                'name' => $service->name,
                'slug' => $service->slug,
                'description' => $service->description,
                'sort_order' => $service->sort_order,
                'is_active' => $service->is_active,
                'price_from' => $service->getAttribute('price_from'),
                'price_to' => $service->getAttribute('price_to'),
                'days_from' => $service->getAttribute('days_from'),
                'days_to' => $service->getAttribute('days_to'),
            ],
            'fields' => $service->fields()->get()->map(fn (ServiceField $field): array => [
                'key' => $field->key,
                'label' => $field->label,
                'type' => $field->type,
                'required' => $field->required,
                'help_text' => $field->help_text,
                'options' => $field->options ?? [],
                'config' => $field->config ?? [],
                'show_if_field' => $field->show_if_field,
                'show_if_equals' => $field->show_if_equals,
            ])->all(),
            'versions' => $service->formVersions()->get()->map(fn (ServiceFormVersion $version): array => [
                'version' => $version->version,
                'published_at' => $version->published_at->toIso8601String(),
                'published_by' => $version->published_by_name,
                'questions' => count($version->schema['fields'] ?? []),
            ])->all(),
            'fieldTypes' => ServiceField::TYPES,
        ]);
    }

    public function update(UpdateServiceRequest $request, Service $service): RedirectResponse
    {
        ConcurrentEdit::guard($request, $service);

        $validated = $request->validated();
        $fields = $validated['fields'];
        unset($validated['fields']);

        DB::transaction(function () use ($service, $validated, $fields) {
            $service->update($this->tidy($validated));

            // (one by one: each removed question is written to the audit trail)
            $service->fields()->whereNotIn('key', array_column($fields, 'key'))->get()->each->delete();

            foreach (array_values($fields) as $position => $field) {
                $service->fields()->updateOrCreate(['key' => $field['key']], [
                    'label' => $field['label'],
                    'type' => $field['type'],
                    'required' => (bool) ($field['required'] ?? false),
                    'help_text' => $field['help_text'] ?? null,
                    'options' => $field['type'] === 'choice' ? array_values($field['options'] ?? []) : null,
                    'config' => $this->cleanConfig($field['config'] ?? []),
                    'show_if_field' => $field['show_if_field'] ?? null,
                    'show_if_equals' => ($field['show_if_field'] ?? null) === null ? null : (string) ($field['show_if_equals'] ?? ''),
                    'position' => $position,
                ]);
            }
        });

        // (a preview that was replaced or removed from the form goes off the disk)
        ServicePreview::prune();

        return back()->with('success', 'Service saved. Publish the form for clients to see the changes.');
    }

    public function destroy(Service $service): RedirectResponse
    {
        $service->delete();

        return redirect()->route('admin.services.index')->with('success', 'Service deleted.');
    }

    public function publish(Service $service): RedirectResponse
    {
        /** @var Admin|null $admin */
        $admin = auth('admin')->user();

        try {
            $version = $service->publishForm($admin);
        } catch (InvalidArgumentException $e) {
            return back()->withErrors(['publish' => $e->getMessage()]);
        }

        return back()->with('success', "Form published as version {$version->version}.");
    }

    /**
     * Every sub category with the id of its category, for the pickers.
     *
     * @return list<array{id: int, name: string, category_id: int}>
     */
    private function subCategories(): array
    {
        $ids = Category::query()->pluck('id', 'slug');

        return PortfolioSubCategory::query()->orderBy('sort_order')->orderBy('name')->get(['id', 'name', 'category_slug'])
            ->filter(fn (PortfolioSubCategory $sub) => isset($ids[$sub->category_slug]))
            ->map(fn (PortfolioSubCategory $sub): array => ['id' => $sub->id, 'name' => $sub->name, 'category_id' => (int) $ids[$sub->category_slug]])
            ->values()
            ->all();
    }

    /** What is saved for a service: a Custom one has no price, and the features are one clean line each. */
    private function tidy(array $validated): array
    {
        $validated['is_custom'] = (bool) ($validated['is_custom'] ?? false);
        $validated['price'] = $validated['is_custom'] ? null : (trim((string) ($validated['price'] ?? '')) ?: null);
        $validated['delivery'] = trim((string) ($validated['delivery'] ?? '')) ?: null;
        $features = array_values(array_filter(array_map(fn ($line) => trim((string) $line), (array) ($validated['features'] ?? []))));
        $validated['features'] = $features === [] ? null : $features;

        return $validated;
    }

    /**
     * @return array<int, array{id: int, label: string}>
     */
    private function categories(): array
    {
        return Category::query()->orderBy('sort_order')->orderBy('label')->get(['id', 'label'])
            ->map(fn (Category $category): array => ['id' => $category->id, 'label' => $category->label])
            ->all();
    }

    /**
     * @param  array<string, mixed>  $config
     * @return array<string, mixed>|null
     */
    private function cleanConfig(array $config): ?array
    {
        $config = array_filter($config, fn ($value) => $value !== null && $value !== '');

        if (isset($config['multiple'])) {
            $config['multiple'] = (bool) $config['multiple'];
        }

        return $config === [] ? null : $config;
    }
}
