<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Opticore Solutions Ltd.</title>
  <link rel="icon" href="/favicon.ico" sizes="any">
  @viteReactRefresh
  @vite('resources/js/new-home/main.tsx')
</head>
<body>
  <div id="new-home-root" data-videos="{{ json_encode($videos) }}" data-services="{{ json_encode($services) }}"></div>
</body>
</html>
