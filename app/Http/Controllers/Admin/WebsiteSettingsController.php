<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\SiteSetting;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * The website's contact details, addresses and social links (the Website section). They used to sit on the
 * Configuration screen, which now keeps the agency-side settings only.
 */
class WebsiteSettingsController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('Admin/WebsiteSettings/Index', [
            'settings' => SiteSetting::current(),
        ]);
    }

    public function update(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'contact_email' => ['nullable', 'email', 'max:255'],
            'phone_usa' => ['nullable', 'string', 'max:50'],
            'phone_bangladesh' => ['nullable', 'string', 'max:50'],
            'whatsapp_number' => ['nullable', 'string', 'max:32', 'regex:/^[+0-9\s\-()]*$/'],
            'address_usa' => ['nullable', 'string', 'max:1000'],
            'address_usa_map_url' => ['nullable', 'url', 'max:500'],
            'address_bangladesh' => ['nullable', 'string', 'max:1000'],
            'address_bangladesh_map_url' => ['nullable', 'url', 'max:500'],
            'social_facebook' => ['nullable', 'url', 'max:500'],
            'social_x' => ['nullable', 'url', 'max:500'],
            'social_instagram' => ['nullable', 'url', 'max:500'],
            'social_linkedin' => ['nullable', 'url', 'max:500'],
            'social_youtube' => ['nullable', 'url', 'max:500'],
            'social_behance' => ['nullable', 'url', 'max:500'],
            'social_pinterest' => ['nullable', 'url', 'max:500'],
            'social_tiktok' => ['nullable', 'url', 'max:500'],
            // the Mushak-6.3 tax invoice: the company's BIN is 13 digits (9 or more are accepted)
            'bin' => ['nullable', 'string', 'regex:/^[0-9]{9,13}$/'],
            'legal_name' => ['nullable', 'string', 'max:255'],
            'challan_address' => ['nullable', 'string', 'max:1000'],
            'responsible_name' => ['nullable', 'string', 'max:255'],
            'responsible_designation' => ['nullable', 'string', 'max:255'],
        ]);

        SiteSetting::current()->update($validated);
        SiteSetting::forgetCache();

        return redirect()->route('admin.website-settings.index')->with('success', 'Website settings updated.');
    }
}
