<?php

namespace Database\Seeders;

use App\Models\PortfolioSubCategory;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

class PortfolioSubCategorySeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $subCategories = [
            'graphic-design' => [
                [
                    'name' => 'Social Media Post',
                    'slug' => 'social-media-post-design',
                    'image' => 'https://images.unsplash.com/photo-1611162617474-5b21e879e113?q=80&w=800',
                ],
                [
                    'name' => 'YouTube Thumbnail',
                    'slug' => 'youtube-thumbnail-design',
                    'image' => 'https://images.unsplash.com/photo-1611162616305-c69b3fa7fbe0?q=80&w=800',
                ],
                [
                    'name' => 'Brochure Design',
                    'slug' => 'brochure-design',
                    'image' => 'https://images.unsplash.com/photo-1586717791821-3f44a563eb4c?q=80&w=800',
                ],
                [
                    'name' => 'Logo Identity',
                    'slug' => 'logo-identity-design',
                    'image' => 'https://images.unsplash.com/photo-1626785774573-4b799315345d?q=80&w=800',
                ],
                ['name' => 'UI/UX Design'],
                ['name' => 'Social Media Creatives'],
            ],
            'digital-marketing' => [
                [
                    'name' => 'Search Engine Optimization',
                    'slug' => 'seo-services',
                    'image' => 'https://images.unsplash.com/photo-1432888498266-38ffec3eaf0a?q=80&w=800',
                ],
                [
                    'name' => 'Social Media Management',
                    'slug' => 'social-media-management',
                    'image' => 'https://images.unsplash.com/photo-1611162618071-b39a2ec055fb?q=80&w=800',
                ],
                [
                    'name' => 'Paid Ads (PPC)',
                    'slug' => 'paid-ads-ppc',
                    'image' => 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?q=80&w=800',
                ],
                ['name' => 'Content Marketing'],
            ],
            'video-editing' => [
                [
                    'name' => 'Reels & Shorts',
                    'slug' => 'reels-shorts-editing',
                    'image' => 'https://images.unsplash.com/photo-1574717024653-61fd2cf4d44d?q=80&w=800',
                ],
                [
                    'name' => 'YouTube Video',
                    'slug' => 'youtube-video-editing',
                    'image' => 'https://images.unsplash.com/photo-1622737133809-d95047b9e673?q=80&w=800',
                ],
                ['name' => 'Corporate & Promo Videos'],
                ['name' => 'Music Videos'],
            ],
            '3d-production' => [
                [
                    'name' => 'Product Render',
                    'slug' => 'product-rendering',
                    'image' => 'https://images.unsplash.com/photo-1633356122544-f134324a6cee?q=80&w=800',
                ],
                [
                    'name' => '3D Animation',
                    'slug' => '3d-animation',
                    'image' => 'https://images.unsplash.com/photo-1617791160505-6f00504e3519?q=80&w=800',
                ],
                ['name' => 'Character Animation'],
                ['name' => 'Architectural Visualization'],
            ],
            'web-development' => [
                [
                    'name' => 'Landing Page',
                    'slug' => 'landing-page-dev',
                    'image' => 'https://images.unsplash.com/photo-1460925895917-afdab827c52f?q=80&w=800',
                ],
                [
                    'name' => 'E-commerce Site',
                    'slug' => 'ecommerce-dev',
                    'image' => 'https://images.unsplash.com/photo-1557821552-17105176677c?q=80&w=800',
                ],
                ['name' => 'Custom Web Applications'],
                ['name' => 'Corporate Portfolios'],
            ],
        ];

        $sortOrder = 1;

        foreach ($subCategories as $categorySlug => $items) {
            foreach ($items as $item) {
                $slug = $item['slug'] ?? Str::slug($item['name']);
                PortfolioSubCategory::updateOrCreate(
                    ['slug' => $slug],
                    [
                        'category_slug' => $categorySlug,
                        'name' => $item['name'],
                        'description' => "Professional {$item['name']} services crafted for your needs.",
                        'image' => $item['image'] ?? 'https://images.unsplash.com/photo-1460925895917-afdab827c52f?q=80&w=800',
                        'sort_order' => $sortOrder++,
                    ]
                );
            }
        }
    }
}
