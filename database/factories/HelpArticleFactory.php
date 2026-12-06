<?php

namespace Database\Factories;

use App\Models\Application;
use App\Models\HelpArticle;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<HelpArticle>
 */
class HelpArticleFactory extends Factory
{
    protected $model = HelpArticle::class;

    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'application_id' => Application::factory(),
            'title' => fake()->sentence(4),
            'category' => fake()->randomElement(['Panduan', 'Akun', 'Transaksi', null]),
            'content' => fake()->paragraphs(2, true),
            'sort_order' => 0,
            'is_published' => true,
        ];
    }
}
