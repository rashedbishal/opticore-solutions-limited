<?php

namespace App\Http\Controllers;

use App\Models\AgencyCredential;
use App\Models\Faq;
use App\Models\JobListing;
use App\Models\PageContent;
use App\Support\Ai\AiSwitch;
use App\Support\Pages\PageDefaults;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;

class PageController extends Controller
{
    public function aboutUs(): Response
    {
        $page = PageContent::contentFor('about');
        $url = fn (?string $path): ?string => $path === null || $path === '' ? null : Storage::disk('public')->url($path);
        $page['md']['image'] = $url($page['md']['image'] ?? null);
        $page['team'] = array_map(fn (array $member): array => ['name' => $member['name'], 'role' => $member['role'] ?? '', 'photo' => $url($member['photo'] ?? null)], $page['team'] ?? []);

        return Inertia::render('About', [
            'page' => $page,
            'credentials' => cache()->remember('about.credentials', 3600, fn (): array => AgencyCredential::query()->where('is_active', true)->orderBy('sort_order')->orderBy('id')->get(['title', 'body'])->all()),
            'meta' => [
                'title' => 'About Us — Opticore Solutions Limited',
                'description' => 'Learn more about Opticore Solutions Limited, our approach, values, and multidisciplinary digital expertise.',
            ],
        ]);
    }

    public function career(): Response
    {
        return Inertia::render('Career', [
            'meta' => [
                'title' => 'Career — Opticore Solutions Limited',
                'description' => 'Explore remote career opportunities with Opticore Solutions Limited',
            ],
            'jobListings' => Cache::remember('career.jobListings', now()->addMinutes(60), fn () => JobListing::query()
                ->where('is_active', true)
                ->orderBy('sort_order')
                ->orderBy('id')
                ->get(['title', 'location', 'type', 'description'])
                ->toArray()),
        ]);
    }

    public function contact(): Response
    {
        return Inertia::render('Contact', [
            'meta' => [
                'title' => 'Contact — Opticore Solutions Limited',
                'description' => 'Contact Opticore Solutions Limited to discuss your next digital project.',
            ],
        ]);
    }

    public function faq(): Response
    {
        return Inertia::render('FAQ', [
            'meta' => [
                'title' => 'FAQ — Opticore Solutions Limited',
                'description' => 'Find answers to common questions about services, pricing, timelines, and project workflow.',
            ],
            'faqs' => Cache::remember('faq.items', now()->addMinutes(60), fn () => Faq::query()
                ->where('is_active', true)
                ->orderBy('sort_order')
                ->orderBy('id')
                ->get(['question', 'answer'])
                ->toArray()),
        ]);
    }

    public function privacyPolicy(): Response
    {
        return Inertia::render('PrivacyPolicy', [
            'sections' => PageContent::contentFor('privacy')['sections'] ?? PageDefaults::for('privacy')['sections'],
            'aiChat' => AiSwitch::on(),
            'meta' => [
                'title' => 'Privacy Policy — Opticore Solutions Limited',
                'description' => 'Review the privacy policy for Opticore Solutions Limited',
            ],
        ]);
    }

    public function termsConditions(): Response
    {
        return Inertia::render('TermsConditions', [
            'sections' => PageContent::contentFor('terms')['sections'] ?? PageDefaults::for('terms')['sections'],
            'meta' => [
                'title' => 'Terms & Conditions — Opticore Solutions Limited',
                'description' => 'Review the terms and conditions for Opticore Solutions Limited',
            ],
        ]);
    }
}
