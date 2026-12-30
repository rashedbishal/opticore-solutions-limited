<?php

namespace Database\Seeders;

use App\Models\Category;
use Illuminate\Database\Seeder;

class CategorySeeder extends Seeder
{
    /**
     * Process steps and "Why Opticore" reasons were previously shared
     * verbatim across all five static service pages — preserved here as
     * each category's starting point, editable independently from now on.
     */
    private const DEFAULT_PROCESS = [
        [
            'title' => 'Brief',
            'description' => 'We align on business goals, audience, deliverables, and the visual or technical direction required to move fast without guesswork.',
        ],
        [
            'title' => 'Concept',
            'description' => 'Our team translates the brief into moodboards, wireframes, story beats, or campaign ideas that sharpen the creative point of view.',
        ],
        [
            'title' => 'Execution',
            'description' => 'Design, editing, production, and development happen with constant quality control, clear milestones, and focused iteration cycles.',
        ],
        [
            'title' => 'Delivery',
            'description' => 'We hand over polished assets, launch-ready experiences, and support materials built for real-world performance across channels.',
        ],
    ];

    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $categories = [
            [
                'slug' => 'graphic-design',
                'scene' => 'design',
                'label' => 'Graphic Design',
                'description' => 'Bold, polished brand visuals built to earn trust at first sight and stay memorable long after the scroll.',
                'icon' => 'PenTool',
            ],
            [
                'slug' => 'digital-marketing',
                'scene' => 'marketing',
                'label' => 'Digital Marketing',
                'description' => 'Performance-minded campaigns that connect strategy, messaging, creative, and conversion into one system.',
                'icon' => 'Globe',
            ],
            [
                'slug' => 'video-editing',
                'scene' => 'video',
                'label' => 'Video Editing',
                'description' => 'Crisp, kinetic edits that turn raw footage into modern brand stories built for retention.',
                'icon' => 'Film',
            ],
            [
                'slug' => '3d-production',
                'scene' => '3d',
                'label' => '3D Production',
                'description' => 'Immersive renders and animation that give ideas volume, realism, and premium presentation value.',
                'icon' => 'Box',
            ],
            [
                'slug' => 'web-development',
                'scene' => 'web',
                'label' => 'Web Development',
                'description' => 'High-performance websites and products designed to convert, scale, and stay unmistakably on-brand.',
                'icon' => 'Code2',
            ],
        ];

        foreach ($categories as $index => $data) {
            Category::query()->updateOrCreate(
                ['slug' => $data['slug']],
                [
                    'label' => $data['label'],
                    'description' => $data['description'],
                    'icon' => $data['icon'],
                    'scene' => $data['scene'],
                    'process' => self::DEFAULT_PROCESS,
                    'is_active' => true,
                    'sort_order' => $index,
                ]
            );

        }
    }
}
