<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

return new class extends Migration
{
    /**
     * A sub category has its own services (Basic, Advanced, Premium, Custom, or any others): each has a price, a delivery time
     * and features; one marked Custom has the same but no price. Each sub category's old fixed plans are copied into services
     * once. The plans themselves stay, for the older Hire Us checkout.
     */
    public function up(): void
    {
        if (Schema::hasColumn('services', 'sub_category_id')) {
            return;
        }

        Schema::table('services', function (Blueprint $table) {
            $table->foreignId('sub_category_id')->nullable()->after('category_id')->constrained('portfolio_sub_categories')->nullOnDelete();
            $table->string('price', 50)->nullable();
            $table->string('delivery', 50)->nullable();
            $table->json('features')->nullable();
            $table->boolean('is_custom')->default(false);
        });

        $categories = DB::table('categories')->pluck('id', 'slug');
        $now = now();

        foreach (DB::table('portfolio_sub_categories')->orderBy('id')->get() as $sub) {
            $categoryId = $categories[$sub->category_slug] ?? null;

            if ($categoryId === null) {
                continue;
            }

            $plans = json_decode((string) $sub->plans, true) ?: [];
            $copies = [
                ['Basic', 'basic'],
                ['Advanced', 'standard'],
                ['Premium', 'premium'],
            ];
            $rows = [];

            foreach ($copies as $position => [$name, $plan]) {
                $features = array_values(array_filter(array_map(fn ($line) => trim((string) $line), (array) data_get($plans, "{$plan}.features"))));
                $rows[] = [
                    'name' => $name,
                    'price' => trim((string) data_get($plans, "{$plan}.price")) ?: null,
                    'delivery' => trim((string) data_get($plans, "{$plan}.delivery")) ?: null,
                    'features' => $features === [] ? null : json_encode($features),
                    'is_custom' => false,
                    'sort_order' => $position + 1,
                ];
            }

            $rows[] = ['name' => 'Custom', 'price' => null, 'delivery' => null, 'features' => null, 'is_custom' => true, 'sort_order' => 4];

            foreach ($rows as $row) {
                DB::table('services')->insert([
                    'id' => (string) Str::ulid(),
                    'category_id' => $categoryId,
                    'sub_category_id' => $sub->id,
                    'slug' => Str::slug($sub->slug.'-'.$row['name']),
                    'description' => null,
                    'is_active' => true,
                    'created_at' => $now,
                    'updated_at' => $now,
                    ...$row,
                ]);
            }
        }
    }

    public function down(): void
    {
        Schema::table('services', function (Blueprint $table) {
            $table->dropConstrainedForeignId('sub_category_id');
            $table->dropColumn(['price', 'delivery', 'features', 'is_custom']);
        });
    }
};
