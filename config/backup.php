<?php

return [
    // How many nightly sets to keep on this server (disk space is limited).
    'keep' => (int) env('BACKUP_KEEP', 7),

    // ARC-11: a copy kept somewhere else. Name a disk from config/filesystems.php
    // that points off this server (for example an S3 or SFTP disk). Empty = no
    // second copy, which means a failed disk loses the backups too.
    'copy_disk' => env('BACKUP_COPY_DISK'),
];
