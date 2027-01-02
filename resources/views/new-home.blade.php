<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  {{-- a light page: not black on a dark system while its styles load --}}
  <meta name="color-scheme" content="light">
  <meta name="csrf-token" content="{{ csrf_token() }}">
  <title>Opticore Solutions Ltd.</title>
  {{-- SEO: the same description and structured data the old home had (resources/js/pages/Home/Index.tsx and app.blade.php) --}}
  <meta name="description" content="From graphic design to web development, Opticore Solutions Limited creates premium digital experiences that help brands grow.">
  <link rel="canonical" href="{{ url('/') }}">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="{{ config('app.name') }}">
  <meta property="og:title" content="Opticore Solutions Ltd.">
  <meta property="og:description" content="From graphic design to web development, Opticore Solutions Limited creates premium digital experiences that help brands grow.">
  <meta property="og:url" content="{{ url('/') }}">
  <meta name="twitter:card" content="summary">
  <meta name="twitter:title" content="Opticore Solutions Ltd.">
  <meta name="twitter:description" content="From graphic design to web development, Opticore Solutions Limited creates premium digital experiences that help brands grow.">
  {{-- Organization/WebSite JSON-LD, as in app.blade.php ('@@' escapes Blade's @-directives) --}}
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
        {{-- (the same loader as app.blade.php) Google Tag Manager: injected on first user interaction (mirroring the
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

                    (function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
                    new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
                    j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
                    'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
                    })(window,document,'script','dataLayer','GTM-P6NS89RJ');

                    events.forEach(function (event) {
                        window.removeEventListener(event, loadGTM);
                    });
                    clearTimeout(fallbackTimer);
                }

                var events = ['mousemove', 'touchstart', 'keydown', 'scroll'];
                var phone = window.matchMedia('(pointer: coarse)').matches;
                var fallbackTimer;

                if (phone) {
                    // A phone: not at the first touch (that is the first swipe, and the tag's scripts would land in the
                    // middle of the scroll's animation), but about 4 s after the page loads, in a quiet moment.
                    events = [];
                    var arm = function () {
                        setTimeout(function () {
                            if (window.requestIdleCallback) {
                                window.requestIdleCallback(loadGTM, { timeout: 6000 });
                            } else {
                                loadGTM();
                            }
                        }, 4000);
                    };
                    if (document.readyState === 'complete') {
                        arm();
                    } else {
                        window.addEventListener('load', arm, { once: true });
                    }
                } else {
                    events.forEach(function (event) {
                        window.addEventListener(event, loadGTM, {
                            once: true,
                            passive: true,
                        });
                    });

                    // Fallback so visitors who never interact (or bots) still get
                    // tracked eventually, instead of never loading GTM at all.
                    fallbackTimer = setTimeout(loadGTM, 8000);
                }
            })();
        </script>
        {{-- End Google Tag Manager --}}
  <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png?v=2">
  <link rel="icon" href="/favicon.ico?v=2" sizes="any">
  <link rel="apple-touch-icon" href="/apple-touch-icon.png?v=3">
  @viteReactRefresh
  @vite('resources/js/new-home/main.tsx')
</head>
<body>
        {{-- Google Tag Manager (noscript) --}}
        <noscript><iframe src="https://www.googletagmanager.com/ns.html?id=GTM-P6NS89RJ"
height="0" width="0" style="display:none;visibility:hidden"></iframe></noscript>
        {{-- End Google Tag Manager (noscript) --}}
  <div id="new-home-root" data-user="{{ json_encode(auth()->check() ? ['name' => auth()->user()->name, 'email' => auth()->user()->email] : null) }}" data-videos="{{ json_encode($videos) }}" data-services="{{ json_encode($services) }}" data-brands="{{ json_encode($brands) }}"></div>
</body>
</html>
