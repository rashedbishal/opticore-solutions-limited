<?php

return [
    /*
    | The thumbnail and the gallery of a sub category (CMS: Website > Sub Categories). An upload of any format is
    | converted in a queued job (ConvertPortfolioMedia), the way the home videos are: pictures become WebP, videos become
    | WebM (VP9 + Opus, with sound). The queue worker stops a job at 60 seconds, so ffmpeg gets the fastest VP9 settings
    | and a shorter time limit of its own; a video it cannot finish in time is shown as Failed, with the reason.
    */
    'thumbnail_edge' => 1000,           // pixels, the longest side (never enlarged)
    'gallery_edge' => 1600,
    'image_quality' => 82,
    'max_image_upload_kb' => 20480,     // 20 MB

    'max_video_upload_kb' => 307200,    // 300 MB
    'video_edge' => 1280,
    'video_max_seconds' => 60,
    'video_crf' => 34,
    'video_cpu_used' => 8,              // 8 is the fastest VP9 can go
    'process_timeout' => 52,            // seconds ffmpeg may run (the queue worker stops a job at 60)

    // blog cover images and brand logos: pictures only, converted to WebP, the longest side at most this (never enlarged)
    'blog_edge' => 1600,
    'brand_edge' => 400,

    // the previews beside the choices of a service's order form: a picture (WebP) or a short silent clip (WebM)
    'preview_edge' => 1000,
    'preview_video_edge' => 640,
    'preview_video_seconds' => 15,
    'preview_directory' => 'service-previews',

    // the About Us page: the Managing Director's portrait and the team's photos (pictures only, converted to WebP)
    'about_md_edge' => 1000,
    'about_team_edge' => 800,

    'disk' => 'public',
    'upload_directory' => 'portfolio-media/uploads',   // on the local (private) disk, until converted
];
