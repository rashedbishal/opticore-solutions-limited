<?php

namespace Database\Factories;

use App\Models\PortfolioSubCategory;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<PortfolioSubCategory>
 */
class PortfolioSubCategoryFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        $name = fake()->unique()->words(2, true);

        return [
            'category_slug' => fake()->randomElement([
                'graphic-design',
                '3d-production',
                'web-development',
                'digital-marketing',
                'video-editing',
            ]),
            'name' => Str::title($name),
            'slug' => Str::slug($name),
            'description' => fake()->sentence(),
            'image' => fake()->imageUrl(800, 600),
            'sort_order' => fake()->numberBetween(0, 50),
        ];
    }
}
