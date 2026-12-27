<?php

/*
| File types allowed in each upload area (SEC-15). A new area gets its own list
| here rather than accepting anything. Executables, scripts and web pages are
| in none of them.
*/

$documents = ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'txt', 'csv', 'jpg', 'jpeg', 'png', 'webp', 'gif'];
$audio = ['mp3', 'm4a', 'wav', 'ogg', 'oga', 'webm', 'weba'];

return [
    // Messages in project rooms and staff chat: documents, pictures, short media and voice notes.
    'chat' => ['extensions' => [...$documents, ...$audio, 'mp4', 'mov', 'zip'], 'max_kb' => 20480],

    // Files staff hand to a client for approval: design, video and source files too.
    'deliverable' => ['extensions' => [...$documents, ...$audio, 'mp4', 'mov', 'webm', 'zip', 'rar', '7z', 'psd', 'ai', 'eps', 'svg', 'fig', 'indd', 'tif', 'tiff'], 'max_kb' => 512000],

    // The team's own project folders.
    'project_file' => ['extensions' => [...$documents, ...$audio, 'mp4', 'mov', 'zip', 'rar', '7z', 'psd', 'ai', 'eps', 'svg', 'fig', 'indd', 'tif', 'tiff'], 'max_kb' => 512000],

    // HR documents about one employee.
    'hr_document' => ['extensions' => ['pdf', 'doc', 'docx', 'jpg', 'jpeg', 'png'], 'max_kb' => 20480],

    // A file a client attaches to a 'file' question of a service order form.
    'order_form' => ['extensions' => [...$documents, 'zip'], 'max_kb' => 20480],

    // Pictures and a PDF attached to an offer email.
    'email_attachment' => ['extensions' => ['pdf', 'jpg', 'jpeg', 'png', 'webp', 'gif'], 'max_kb' => 10240],
];
