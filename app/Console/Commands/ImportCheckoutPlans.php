<?php

namespace App\Console\Commands;

use App\Models\Category;
use App\Models\PortfolioSubCategory;
use App\Models\Service;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Illuminate\Support\Str;

#[Signature('catalogue:import-plans {--publish : Switch the new services on; otherwise they are saved switched off for review}')]
#[Description('Copy the old instant-checkout plans into the new service catalogue (CAT-02). Safe to run again.')]
class ImportCheckoutPlans extends Command
{
    public function handle(): int
    {
        $made = 0;
        $categories = Category::query()->pluck('id', 'slug');

        foreach (PortfolioSubCategory::query()->orderBy('id')->get() as $old) {
            $categoryId = $categories[$old->category_slug] ?? null;
            $slug = Str::slug("{$old->category_slug}-{$old->slug}");

            if ($categoryId === null || Service::withTrashed()->where('slug', $slug)->exists()) {
                continue;
            }

            $plans = collect($old->plans ?? [])->filter(fn ($p): bool => is_array($p));
            $prices = $plans->pluck('price')->filter(fn ($p): bool => is_numeric($p))->map(fn ($p): int => (int) $p);
            $days = $plans->pluck('delivery')->filter(fn ($d): bool => is_numeric($d))->map(fn ($d): int => (int) $d);

            $service = Service::create([
                'category_id' => $categoryId, 'name' => $old->name, 'slug' => $slug, 'description' => $old->description,
                'sort_order' => (int) $old->sort_order, 'is_active' => (bool) $this->option('publish'),
            ]);
            $service->forceFill([
                'price_from' => $prices->isNotEmpty() ? $prices->min() : (is_numeric($old->price) ? (int) $old->price : null),
                'price_to' => $prices->isNotEmpty() ? $prices->max() : null,
                'days_from' => $days->isNotEmpty() ? $days->min() : null,
                'days_to' => $days->isNotEmpty() ? $days->max() : null,
            ])->save();

            $position = 0;

            if ($plans->isNotEmpty()) {
                $service->fields()->create([
                    'key' => 'plan', 'label' => 'Which plan do you want?', 'type' => 'choice', 'required' => true, 'position' => $position++,
                    'options' => $plans->map(fn ($p, $name): array => ['value' => (string) $name, 'label' => Str::headline((string) $name)])->values()->all(),
                    'config' => [],
                ]);
            }

            $service->fields()->create(['key' => 'brief', 'label' => 'Tell us what you need', 'type' => 'text', 'required' => true, 'position' => $position, 'config' => ['max_length' => 5000]]);

            // Publishing needs a person; the form is published when staff switch the service on.
            $made++;
        }

        $this->info("{$made} service(s) created".($this->option('publish') ? '. Publish each form from the Services screen so clients can use it.' : ', switched off. Review them under Services.'));

        return self::SUCCESS;
    }
}
