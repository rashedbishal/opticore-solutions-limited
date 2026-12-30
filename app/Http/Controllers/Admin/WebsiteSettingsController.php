<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\SiteSetting;
use App\Support\ConcurrentEdit;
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
            'version' => ConcurrentEdit::version(SiteSetting::current()),
            // the reviews switch is the mother admin's alone
            'canSwitchReviews' => (bool) auth('admin')->user()?->isMotherAdmin(),
            'showReviews' => SiteSetting::current()->show_reviews,
        ]);
    }

    /** Shows or hides the "What clients say" section on every sub category page. Mother admin only. */
    public function reviews(Request $request): RedirectResponse
    {
        abort_unless(auth('admin')->user()?->isMotherAdmin(), 403);

        $validated = $request->validate(['show_reviews' => ['required', 'boolean']]);

        SiteSetting::current()->forceFill(['show_reviews' => $validated['show_reviews']])->save();
        SiteSetting::forgetCache();

        return back()->with('success', $validated['show_reviews'] ? 'Client reviews are now shown on the sub category pages.' : 'Client reviews are now hidden.');
    }

    public function update(Request $request): RedirectResponse
    {
        ConcurrentEdit::guard($request, SiteSetting::current());

        $validated = $request->validate([
            'contact_email' => ['nullable', 'email', 'max:255'],
            'phone_usa' => ['nullable', 'string', 'max:50'],
            'phone_bangladesh' => ['nullable', 'string', 'max:50'],
            'whatsapp_number' => ['nullable', 'string', 'max:32', 'regex:/^[+0-9\s\-()]*$/'],
            'address_usa' => ['nullable', 'string', 'max:1000'],
            'address_usa_map_url' => ['nullable', 'url:http,https', 'max:500'],
            'address_bangladesh' => ['nullable', 'string', 'max:1000'],
            'address_bangladesh_map_url' => ['nullable', 'url:http,https', 'max:500'],
            'social_facebook' => ['nullable', 'url:http,https', 'max:500'],
            'social_x' => ['nullable', 'url:http,https', 'max:500'],
            'social_instagram' => ['nullable', 'url:http,https', 'max:500'],
            'social_linkedin' => ['nullable', 'url:http,https', 'max:500'],
            'social_youtube' => ['nullable', 'url:http,https', 'max:500'],
            'social_behance' => ['nullable', 'url:http,https', 'max:500'],
            'social_pinterest' => ['nullable', 'url:http,https', 'max:500'],
            'social_tiktok' => ['nullable', 'url:http,https', 'max:500'],
            // the Mushak-6.3 tax invoice: the company's BIN is 13 digits (9 or more are accepted)
            'bin' => ['nullable', 'string', 'regex:/^[0-9]{9,13}$/'],
            'legal_name' => ['nullable', 'string', 'max:255'],
            'challan_address' => ['nullable', 'string', 'max:1000'],
            'responsible_name' => ['nullable', 'string', 'max:255'],
            'responsible_designation' => ['nullable', 'string', 'max:255'],
        ], [
            'url' => 'The :attribute must be a web address starting with http:// or https://.',
            'bin.regex' => 'The BIN must be 9 to 13 digits.',
            'whatsapp_number.regex' => 'The WhatsApp number may only contain digits, spaces, + - and brackets.',
        ], [
            'contact_email' => 'contact email', 'phone_usa' => 'USA phone', 'phone_bangladesh' => 'Bangladesh phone',
            'whatsapp_number' => 'WhatsApp number', 'address_usa' => 'USA address', 'address_bangladesh' => 'Bangladesh address',
            'address_usa_map_url' => 'USA map link', 'address_bangladesh_map_url' => 'Bangladesh map link',
            'social_facebook' => 'Facebook link', 'social_x' => 'X (Twitter) link', 'social_instagram' => 'Instagram link',
            'social_linkedin' => 'LinkedIn link', 'social_youtube' => 'YouTube link', 'social_behance' => 'Behance link',
            'social_pinterest' => 'Pinterest link', 'social_tiktok' => 'TikTok link', 'bin' => 'BIN',
            'legal_name' => 'legal name', 'challan_address' => 'challan address',
            'responsible_name' => 'responsible person', 'responsible_designation' => 'designation',
        ]);

        SiteSetting::current()->update($validated);
        SiteSetting::forgetCache();

        return redirect()->route('admin.website-settings.index')->with('success', 'Website settings updated.');
    }
}
