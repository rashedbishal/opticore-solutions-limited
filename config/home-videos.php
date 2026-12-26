<?php

return [
    /*
    | The videos of the new home page (CMS: Website > Home videos). An upload of any format is converted to WebM
    | with ffmpeg in a queued job: no sound, the first `max_seconds` seconds, the longest side at most `max_edge`
    | pixels, and fast VP9 settings so that a conversion fits in the queue worker's 60 second limit.
    */
    'ffmpeg' => env('FFMPEG_BINARY', 'ffmpeg'),
    'ffprobe' => env('FFPROBE_BINARY', 'ffprobe'),

    'max_upload_kb' => 102400,          // 100 MB
    'max_description' => 300,           // characters
    'max_seconds' => 15,
    'max_edge' => 640,
    'crf' => 34,
    'process_timeout' => 50,            // seconds ffmpeg may run (the queue worker stops a job at 60)

    // images (swarm only): any format ffmpeg can read, converted to WebP, the longest side at most `image_edge` pixels
    'max_image_upload_kb' => 20480,     // 20 MB
    'image_edge' => 1000,
    'image_quality' => 80,

    // a list holds any number of videos; the page's graphics play 8 at a time and roll the others in as it runs
    'lists' => ['reels', 'swarm'],

    'disk' => 'public',
    'directory' => 'home-videos',
];
