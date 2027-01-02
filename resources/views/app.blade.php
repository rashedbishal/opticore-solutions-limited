@php
    // The CMS (admin panel, staff portal and their security screens) is private: no analytics tag runs there.
    $cmsPage = request()->is('admin', 'admin/*', 'staff', 'staff/*', 'screen/*', 'two-factor/*');

    // Pages with one look, the light one: the CMS, the staff portal, sign-in and the website. The visitor's dark
    // choice is not applied to them, or they open dark for a moment.
    $component = $page['component'] ?? '';
    $lightOnly = (bool) preg_match('#^(Admin/|Staff/|Auth/|Blogs/|(About|Contact|FAQ|Career|PrivacyPolicy|TermsConditions|StartServices|StartServiceDetail|ServiceCheckout|ServiceThankYou)$)#', $component);
    $cmsShell = (bool) preg_match('#^(Admin|Staff)/(?!.*Login)#', $component);

    // The website's own pages (the services, the company pages, the blog, checkout) are set entirely in SF Pro (measured
    // with the browser's own font report on every one of them: no glyph is drawn in Inter, Metropolis or Roboto Mono), so
    // none of those three is fetched for them. The CMS, the staff portal, sign-in and the client portal still are.
    $siteFace = (bool) preg_match('#^(Blogs/|(About|Contact|FAQ|Career|PrivacyPolicy|TermsConditions|StartServices|StartServiceDetail|ServiceCheckout|ServiceThankYou)$)#', $component);

    // In development a stylesheet asks for the fonts from Vite's address or from the site's own, depending on how it
    // was loaded, so both are preloaded there. Built, there is only the site's own.
    $fontHosts = array_unique(['', is_file(public_path('hot')) ? trim((string) file_get_contents(public_path('hot'))) : '']);
@endphp
<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}" @class(['cms-glass-root' => $cmsShell, 'no-native-bar' => in_array($component, ['StartServices', 'StartServiceDetail'], true)])>
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <meta name="color-scheme" content="{{ $lightOnly ? 'light' : 'light dark' }}">
        <meta name="theme-color" content="#fcfcfd">

        <meta name="csrf-token" content="{{ csrf_token() }}">
        <link rel="canonical" href="{{ url()->current() }}">
        <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png?v=2">
        <link rel="icon" href="/favicon.ico?v=2" sizes="any">
        <link rel="apple-touch-icon" href="/apple-touch-icon.png?v=3">
        @if (request()->is('admin', 'admin/*'))
            {{-- Admin only: lets admins "Add to Home Screen" for call alerts. --}}
            <link rel="manifest" href="/admin.webmanifest">
            <meta name="apple-mobile-web-app-capable" content="yes">
            <meta name="apple-mobile-web-app-title" content="Opticore CMS">
        @endif

        {{-- Organization/WebSite JSON-LD so Google can understand the brand's
             identity and social profiles (a contributing signal toward rich
             results like sitelinks — not something that can be forced
             directly). Built from the same SiteSetting singleton the footer
             uses, so it stays in sync with the admin-editable social links.

             The '@@context'/'@@type'/etc keys below use Blade's '@@' escape:
             Blade scans the whole file for `@word` directives even inside
             PHP code, and Laravel's built-in `@context`/`@endcontext`
             directive (for the Context facade) would otherwise silently
             swallow the literal "@context" JSON-LD key. --}}
        @php($siteSettings = \App\Models\SiteSetting::current()->toPublicArray())
        <script type="application/ld+json">
            {!! json_encode([
                '@@context' => 'https://schema.org',
                '@@graph' => [
                    [
                        '@@type' => 'Organization',
                        '@@id' => url('/').'#organization',
                        'name' => config('app.name'),
                        'url' => url('/'),
                        'logo' => asset('images/logo/opticore-logo.png'),
                        'email' => $siteSettings['email'],
                        'sameAs' => array_values(array_filter([
                            $siteSettings['socialFacebook'],
                            $siteSettings['socialX'],
                            $siteSettings['socialInstagram'],
                            $siteSettings['socialLinkedin'],
                            $siteSettings['socialYoutube'],
                            $siteSettings['socialBehance'],
                            $siteSettings['socialPinterest'],
                            $siteSettings['socialTiktok'],
                        ])),
                    ],
                    [
                        '@@type' => 'WebSite',
                        '@@id' => url('/').'#website',
                        'name' => config('app.name'),
                        'url' => url('/'),
                        'publisher' => ['@@id' => url('/').'#organization'],
                    ],
                ],
            ], JSON_UNESCAPED_SLASHES) !!}
        </script>

        {{-- Preload both logos so they're ready before React paints the navbar.
             Both are ~20 KB so the cost of fetching both is negligible, and
             media-query-conditioned preloads are poorly supported and cause
             console warnings when the query doesn't match. --}}
        <link rel="preload" as="image" href="/images/logo/opticore-logo.webp" fetchpriority="high">
        <link rel="preload" as="image" href="/images/logo/opticore-logo-dark.webp" fetchpriority="high">

        @unless ($siteFace)
        {{-- Metropolis ExtraBold (weight 800, see .site-typography's h1-h6 rule
             in app.css) is the heaviest-used heading weight — the homepage hero
             <h1> and SectionHeader.tsx both render in it above the fold. It's
             self-hosted with font-display: swap, so without a preload hint the
             browser only discovers it needs the file once it parses the CSS and
             matches it against the DOM, fetching it later than necessary and
             widening the visible fallback-font flash/reflow on first paint.
             Preloading here starts the fetch in parallel with app.css/app.tsx. --}}
        <link rel="preload" as="font" type="font/woff2" href="{{ \Illuminate\Support\Facades\Vite::asset('resources/fonts/metropolis/Metropolis-ExtraBold.woff2') }}" crossorigin>

        {{-- Inter Variable (regular, non-italic) is the body-copy font on every
             public page (--font-sans in app.css), so unlike the headline weight
             above it's needed for nearly all above-the-fold text, not just
             headings. Same rationale: without this hint the browser only
             discovers it after parsing app.css. Only the non-italic axis is
             preloaded — italic text is rare enough on this site that eagerly
             fetching both weights isn't worth the extra bytes on the critical
             path. --}}
        <link rel="preload" as="font" type="font/woff2" href="{{ \Illuminate\Support\Facades\Vite::asset('resources/fonts/Inter/Inter-VariableFont_opsz,wght.woff2') }}" crossorigin>
        @endunless

        {{-- SF Pro is the face of the website, the sign-in screens and the portals: fetched at once, so that the text
             is not first drawn in another font --}}
        @foreach ($fontHosts as $fontHost)
            @foreach (['regular', 'medium', 'bold'] as $weight)
                {{-- the website's pages use the Latin cut (a quarter of the size, start-services.css); the rest, the full font --}}
                <link rel="preload" as="font" type="font/woff2" href="{{ $fontHost }}/fonts/sf-pro/{{ $weight }}{{ $siteFace ? '.latin' : '' }}.woff2" crossorigin>
            @endforeach
        @endforeach

        @unless ($siteFace)
        <link rel="preconnect" href="https://fonts.googleapis.com">
        <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
        {{-- Only Roboto Mono is actually rendered: --font-sans resolves to the self-hosted Geist Variable font (see resources/css/app.css), so Plus Jakarta Sans was never visible. --}}
        {{-- Roboto Mono isn't needed for first paint (body text uses the self-hosted Geist font), so load it without blocking the render: swap the media type once it's fetched. An inline `onload` attribute can't satisfy CSP (hashes don't cover event-handler attributes), so the swap runs from an inline <script> instead, which SecurityHeaders hashes and allows like any other inline script here. --}}
        <link
            id="font-roboto-mono"
            rel="stylesheet"
            href="https://fonts.googleapis.com/css2?family=Roboto+Mono:wght@400;600&display=swap"
            media="print"
        >
        <script>
            document.getElementById('font-roboto-mono').addEventListener('load', function () {
                this.media = 'all';
            });
        </script>
        <noscript>
            <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Roboto+Mono:wght@400;600&display=swap">
        </noscript>
        @endunless

        @unless ($cmsPage)
        {{-- Google Tag Manager: injected on first user interaction (mirroring the
             same interaction-or-fallback-timeout pattern AppLayout uses to defer
             the chat widgets), rather than on `load`. gtm.js's evaluation and the
             tags/pixels it loads in turn are the single largest main-thread cost
             on this site, so keeping it off the critical path until the visitor
             has actually engaged (or a fallback timer elapses) keeps it from
             competing with hydration and initial rendering. --}}
        <script>
            (function () {
                var fired = false;

                function loadGTM() {
                    if (fired) {
                        return;
                    }
                    fired = true;
                    clearTimeout(waitTimer);

                    (function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
                    new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
                    j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
                    'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
                    })(window,document,'script','dataLayer','GTM-P6NS89RJ');

                    events.forEach(function (event) {
                        window.removeEventListener(event, whenStill);
                    });
                    clearTimeout(fallbackTimer);
                }

                // Running the tags froze a low-end phone for a third of a second, right under the visitor's first
                // swipe: each touch or scroll puts them off until the page has been left alone for a moment.
                var waitTimer;

                function whenStill() {
                    clearTimeout(waitTimer);
                    waitTimer = setTimeout(loadGTM, 2000);
                }

                var events = ['mousemove', 'touchstart', 'keydown', 'scroll'];
                var fallbackTimer;

                function arm() {
                    events.forEach(function (event) {
                        window.addEventListener(event, whenStill, {
                            passive: true,
                        });
                    });

                    // Fallback so visitors who never interact (or bots) still get
                    // tracked eventually, instead of never loading GTM at all. The last
                    // one is for a visitor who never stops moving.
                    fallbackTimer = setTimeout(function () {
                        if (!waitTimer) {
                            loadGTM();
                        } else {
                            fallbackTimer = setTimeout(loadGTM, 12000);
                        }
                    }, 8000);
                }

                // The home page loads this page out of sight (startLink.js): no tags until it is shown, or a phone
                // downloads and runs them twice over for a page nobody may open.
                var frame = window.frameElement;

                if (frame && frame.getAttribute('aria-hidden') === 'true') {
                    window.addEventListener('osl:shown', arm, { once: true });
                } else {
                    arm();
                }
            })();
        </script>
        {{-- End Google Tag Manager --}}
        @endunless

        {{-- Inlined to avoid an extra render-blocking network request before paint --}}
        @unless ($lightOnly)
        <script>
            (function () {
                try {
                    var stored = localStorage.getItem('preferred-theme');
                    var theme =
                        stored ||
                        (window.matchMedia('(prefers-color-scheme: dark)').matches
                            ? 'dark'
                            : 'light');
                    if (theme === 'dark') {
                        document.documentElement.classList.add('dark');
                        var meta = document.querySelector('meta[name="theme-color"]');
                        if (meta) {
                            meta.setAttribute('content', '#0a0a0a');
                        }
                    }
                } catch (e) {}
            })();
        </script>
        @endunless

        @viteReactRefresh
        {{-- the page's own file is named too, so that its stylesheets are in the head: a server-rendered page would
             otherwise show unstyled until its script had run --}}
        @vite(['resources/css/app.css', 'resources/js/app.tsx', "resources/js/pages/{$page['component']}.tsx"])
        {{-- Per-page structured data (e.g. Article on blog posts), already
             JSON-encoded and tag-escaped by the controller. --}}
        @isset($articleSchema)
            <script type="application/ld+json">{!! $articleSchema !!}</script>
        @endisset
        <x-inertia::head>
            <title>{{ $pageTitle ?? 'Opticore Solutions Limited' }}</title>
            @isset($pageDescription)
                <meta name="description" content="{{ $pageDescription }}">
            @endisset
        </x-inertia::head>
    </head>
    <body class="bg-background font-sans antialiased">
        @unless ($cmsPage)
        {{-- Google Tag Manager (noscript) --}}
        <noscript><iframe src="https://www.googletagmanager.com/ns.html?id=GTM-P6NS89RJ"
height="0" width="0" style="display:none;visibility:hidden"></iframe></noscript>
        {{-- End Google Tag Manager (noscript) --}}
        @endunless
        <x-inertia::app />
    </body>
</html>
