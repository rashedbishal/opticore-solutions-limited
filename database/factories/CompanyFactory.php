<?php

namespace Database\Factories;

use App\Models\Company;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Company>
 */
class CompanyFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'name' => fake()->unique()->company(),
            'type' => Company::TYPE_COMPANY,
            'industry' => fake()->randomElement(['Real estate', 'Restaurant', 'Education']),
            'phone' => fake()->phoneNumber(),
        ];
    }

    public function individual(): static
    {
        return $this->state(['type' => Company::TYPE_INDIVIDUAL]);
    }
}
